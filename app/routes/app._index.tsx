import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Button,
  Card,
  DataTable,
  Icon,
  InlineGrid,
  InlineStack,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";
import { CheckCircleIcon } from "@shopify/polaris-icons";

import { authenticate } from "../shopify.server";
import { StatTile } from "../components/StatTile";
import { SectionHeading } from "../components/SectionHeading";
import { Dot } from "../components/Dot";
import { useAppToast } from "../hooks/useAppToast";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shopName = session.shop.replace(/\.myshopify\.com$/, "");
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return {
    greeting: `${greeting}, ${shopName}`,
    shopDomain: session.shop,
    phoneNumber: "+92 317 6683449",
    stats: {
      messagesSent: "4,128",
      deliveryRate: "98.4%",
      replyRate: "31.2%",
      revenueInfluenced: "$18,340",
    },
    setup: {
      whatsappConnected: true,
      chatbotEnabled: true,
      automationsLive: 2,
      templatesApproved: 5,
    },
    activity: [
      ["Order confirmation sent to Ali Ahmed for #1042", "2m", "success"],
      ["Sarah Khan replied — moved to Inbox", "7m", "info"],
      ["Shipping update sent for #1039 · delivered", "18m", "success"],
      ["Template order_confirmation_v2 approved by Meta", "1h", "attention"],
      ["Send failed for #1031 · number not on WhatsApp", "2h", "critical"],
      ["Abandoned cart · Hour 1 triggered 6 times", "3h", "success"],
    ] as Array<[string, string, "success" | "info" | "attention" | "critical"]>,
    topAutomations: [
      ["Order confirmation", "2,140"],
      ["Shipping update", "1,318"],
      ["Abandoned cart · H1", "402"],
      ["Delivered thanks", "180"],
      ["Review request", "88"],
    ],
    health: [
      ["Meta Cloud API", "142 ms", "success"],
      ["Shopify webhooks", "2s p95", "success"],
      ["Send queue", "0 backlog", "success"],
      ["Template approvals", "1 pending", "attention"],
      ["Token rotated", "18 days ago", "success"],
    ] as Array<[string, string, "success" | "attention"]>,
  };
};

export default function DashboardRoute() {
  const data = useLoaderData<typeof loader>();
  const toast = useAppToast();

  return (
    <Page
      title={data.greeting}
      subtitle={`What's moving on ${data.shopDomain} — last 7 days.`}
      primaryAction={{
        content: "Send test message",
        onAction: () => toast.success("Test message queued for delivery."),
      }}
      secondaryActions={[
        {
          content: "Last 7 days",
          onAction: () => toast.success("Range: last 7 days."),
        },
        { content: "Setup wizard", url: "/app/wizard" },
      ]}
    >
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Card>
              <InlineStack align="space-between" blockAlign="center" gap="300" wrap={false}>
                <InlineStack gap="200" blockAlign="center">
                  <Icon source={CheckCircleIcon} tone="base" />
                  <BlockStack gap="050">
                    <Text as="h3" variant="headingSm">
                      {`WhatsApp connected · ${data.phoneNumber}`}
                    </Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      Order confirmations and shipping updates are live. Reply-rate
                      below is a 7-day rolling average.
                    </Text>
                  </BlockStack>
                </InlineStack>
                <Button url="/app/settings">Open settings</Button>
              </InlineStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Get Herald ready"
                  subtitle="Three quick wins to hit before your first live send."
                />
                <BlockStack gap="300">
                  <SetupStep
                    label="Connect WhatsApp Business"
                    detail={
                      data.setup.whatsappConnected
                        ? `Connected as ${data.phoneNumber}.`
                        : "Register your phone number and paste the Meta credentials."
                    }
                    done={data.setup.whatsappConnected}
                    actionLabel={data.setup.whatsappConnected ? "Manage" : "Connect"}
                    actionUrl={data.setup.whatsappConnected ? "/app/settings" : "/app/wizard"}
                  />
                  <SetupStep
                    label="Turn on the AI Chatbot"
                    detail={
                      data.setup.chatbotEnabled
                        ? "Hybrid role, syncing product catalog and 12 FAQs."
                        : "Answer product questions 24/7 with your Shopify catalog."
                    }
                    done={data.setup.chatbotEnabled}
                    actionLabel="Open chatbot"
                    actionUrl="/app/chatbot"
                  />
                  <SetupStep
                    label="Enable revenue automations"
                    detail={`${data.setup.automationsLive} live · abandoned cart, order confirmation.`}
                    done={data.setup.automationsLive > 0}
                    actionLabel="View automations"
                    actionUrl="/app/automations"
                  />
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
              <StatTile
                label="Messages sent"
                value={data.stats.messagesSent}
                hint="▲ 18% vs previous 7d"
              />
              <StatTile
                label="Delivery rate"
                value={data.stats.deliveryRate}
                hint="▲ 0.6 pp"
              />
              <StatTile
                label="Reply rate"
                value={data.stats.replyRate}
                hint="▼ 2.1 pp"
              />
              <StatTile
                label="Revenue influenced"
                value={data.stats.revenueInfluenced}
                hint="▲ 24% vs previous 7d"
                href="/app/analytics"
              />
            </InlineGrid>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Recent activity"
                  subtitle="Latest sends, replies and system events"
                  action={<Button url="/app/activity" variant="plain">View all</Button>}
                />
                <BlockStack gap="200">
                  {data.activity.map(([text, when, tone], i) => (
                    <InlineStack key={i} align="space-between" blockAlign="center" gap="300" wrap={false}>
                      <InlineStack gap="200" blockAlign="center" wrap={false}>
                        <Dot tone={tone} />
                        <Text as="span" variant="bodyMd">{text}</Text>
                      </InlineStack>
                      <Text as="span" tone="subdued" variant="bodySm">{when}</Text>
                    </InlineStack>
                  ))}
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section variant="oneHalf">
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Top automations"
                  subtitle="By sends this week"
                  action={<Button url="/app/automations" variant="plain">Manage</Button>}
                />
                <DataTable
                  columnContentTypes={["text", "numeric"]}
                  headings={["Automation", "Sends"]}
                  rows={data.topAutomations}
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section variant="oneHalf">
            <Card>
              <BlockStack gap="400">
                <SectionHeading title="Health" subtitle="Meta & Shopify · live" />
                <BlockStack gap="200">
                  {data.health.map(([label, value, tone]) => (
                    <InlineStack key={label} align="space-between" blockAlign="center">
                      <InlineStack gap="200" blockAlign="center">
                        <Dot tone={tone} />
                        <Text as="span" variant="bodyMd">{label}</Text>
                      </InlineStack>
                      <Text as="span" tone="subdued" variant="bodySm" numeric>
                        {value}
                      </Text>
                    </InlineStack>
                  ))}
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}

type SetupStepProps = {
  label: string;
  detail: string;
  done: boolean;
  actionLabel: string;
  actionUrl: string;
};

function SetupStep({ label, detail, done, actionLabel, actionUrl }: SetupStepProps) {
  return (
    <InlineStack align="space-between" blockAlign="center" gap="400" wrap={false}>
      <InlineStack gap="300" blockAlign="center">
        <Badge tone={done ? "success" : undefined}>{done ? "Done" : "To do"}</Badge>
        <BlockStack gap="050">
          <Text as="span" variant="bodyMd" fontWeight="semibold">
            {label}
          </Text>
          <Text as="span" tone="subdued" variant="bodySm">
            {detail}
          </Text>
        </BlockStack>
      </InlineStack>
      <Button url={actionUrl} variant={done ? "tertiary" : "primary"}>
        {actionLabel}
      </Button>
    </InlineStack>
  );
}
