import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  DataTable,
  InlineGrid,
  InlineStack,
  Layout,
  List,
  Page,
  Text,
} from "@shopify/polaris";
import { useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { StatTile } from "../components/StatTile";
import { useAppToast } from "../hooks/useAppToast";

type PlanKey = "starter" | "growth" | "scale";

type Plan = {
  key: PlanKey;
  name: string;
  price: string;
  cadence: string;
  includes: string;
  perks: string[];
  cta: string;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    currentPlan: "growth" as PlanKey,
    conversations: {
      thisMonth: 612,
      included: 1000,
      overage: 0,
      overageRate: "$0.008",
    },
    invoices: [
      ["Sep 1, 2026", "Growth · Monthly", "$29.00", "Paid"],
      ["Aug 1, 2026", "Growth · Monthly", "$29.00", "Paid"],
      ["Jul 1, 2026", "Starter · Monthly", "$9.00", "Paid"],
    ],
  };
};

const PLANS: Plan[] = [
  {
    key: "starter",
    name: "Starter",
    price: "$9",
    cadence: "per month",
    includes: "200 service conversations",
    perks: ["Inbox", "Order confirmations", "Shipping updates", "1 team seat"],
    cta: "Downgrade",
  },
  {
    key: "growth",
    name: "Growth",
    price: "$29",
    cadence: "per month",
    includes: "1,000 service conversations",
    perks: ["Everything in Starter", "Abandoned cart", "AI Chatbot", "5 team seats", "Segments"],
    cta: "Current plan",
  },
  {
    key: "scale",
    name: "Scale",
    price: "$99",
    cadence: "per month",
    includes: "5,000 service conversations",
    perks: ["Everything in Growth", "Custom automations", "Priority support", "Unlimited seats"],
    cta: "Upgrade",
  },
];

export default function BillingRoute() {
  const { currentPlan, conversations, invoices } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const [selected, setSelected] = useState<PlanKey>(currentPlan);

  return (
    <Page
      title="Billing"
      subtitle="Charged monthly via Shopify. Cancel anytime — no proration surprises."
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: selected === currentPlan ? "You're on this plan" : `Confirm ${planName(selected)}`,
        disabled: selected === currentPlan,
        onAction: () => toast.success(`Redirecting to Shopify to confirm ${planName(selected)}.`),
      }}
      secondaryActions={[
        {
          content: "Download invoices",
          onAction: () => toast.success("Invoice bundle emailed to you."),
        },
      ]}
    >
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Banner tone="info">
              <p>
                Herald bills through Shopify's Billing API. Nothing enters your Herald
                account directly — you approve every charge in the Shopify admin.
              </p>
            </Banner>
          </Layout.Section>

          <Layout.Section>
            <InlineGrid columns={{ xs: 1, sm: 3 }} gap="400">
              <StatTile
                label="Plan"
                value={planName(currentPlan)}
                hint={`Renews Oct 1 · ${PLANS.find((p) => p.key === currentPlan)?.price}/mo`}
                tone="success"
              />
              <StatTile
                label="Conversations this month"
                value={`${conversations.thisMonth.toLocaleString()} / ${conversations.included.toLocaleString()}`}
                hint={`${Math.round((conversations.thisMonth / conversations.included) * 100)}% of included`}
              />
              <StatTile
                label="Overage this month"
                value={conversations.overage === 0 ? "$0.00" : `$${conversations.overage.toFixed(2)}`}
                hint={`Charged at ${conversations.overageRate} per extra conversation`}
                tone={conversations.overage > 0 ? "warning" : "default"}
              />
            </InlineGrid>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Change plan"
                  subtitle="Prices in USD. Applied at the next renewal — no partial-month charges."
                />
                <InlineGrid columns={{ xs: 1, sm: 3 }} gap="400">
                  {PLANS.map((p) => (
                    <PlanCard
                      key={p.key}
                      plan={p}
                      current={p.key === currentPlan}
                      selected={p.key === selected}
                      onSelect={() => setSelected(p.key)}
                    />
                  ))}
                </InlineGrid>
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Invoices"
                  action={
                    <Button
                      variant="plain"
                      onClick={() => toast.success("Full history opens in a new tab.")}
                    >
                      View all
                    </Button>
                  }
                />
                <DataTable
                  columnContentTypes={["text", "text", "numeric", "text"]}
                  headings={["Date", "Plan", "Amount", "Status"]}
                  rows={invoices}
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <Banner
              tone="warning"
              title="Cancel Herald"
              action={{
                content: "Cancel subscription",
                onAction: () => toast.error("Cancellation runs from the Shopify admin."),
              }}
            >
              <p>
                Cancelling stops sends immediately. Your data stays for 30 days in case
                you reactivate, then gets purged per GDPR.
              </p>
            </Banner>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}

function PlanCard({
  plan,
  current,
  selected,
  onSelect,
}: {
  plan: Plan;
  current: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      style={{
        all: "unset",
        cursor: "pointer",
        display: "block",
        width: "100%",
        padding: 16,
        borderRadius: 8,
        border: `1px solid var(--p-color-border${selected ? "-emphasis" : ""})`,
        borderWidth: selected ? 2 : 1,
        background: "var(--p-color-bg-surface)",
        boxSizing: "border-box",
      }}
    >
      <BlockStack gap="300" inlineAlign="start">
        <InlineStack gap="200" blockAlign="center">
          <Text as="span" variant="headingSm" fontWeight="semibold">
            {plan.name}
          </Text>
          {current ? <Badge tone="success">Current</Badge> : null}
        </InlineStack>
        <InlineStack gap="100" blockAlign="baseline">
          <Text as="span" variant="headingLg" fontWeight="semibold">
            {plan.price}
          </Text>
          <Text as="span" tone="subdued" variant="bodySm">
            {plan.cadence}
          </Text>
        </InlineStack>
        <Text as="span" tone="subdued" variant="bodySm">
          {plan.includes}
        </Text>
        <List>
          {plan.perks.map((p) => (
            <List.Item key={p}>{p}</List.Item>
          ))}
        </List>
      </BlockStack>
    </button>
  );
}

function planName(key: PlanKey): string {
  return PLANS.find((p) => p.key === key)?.name ?? key;
}
