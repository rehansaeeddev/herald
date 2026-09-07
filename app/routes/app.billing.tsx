import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  IndexTable,
  InlineStack,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

const STATS = [
  { label: "Included conversations", value: "1,000",  hint: "Used 612 · 61%" },
  { label: "Overage rate",           value: "$0.03",  hint: "per conversation" },
  { label: "Meta pass-through",      value: "$18.40", hint: "this billing cycle" },
  { label: "Renews",                 value: "Sep 24", hint: "via Shopify Billing" },
];

const PLANS = [
  { name: "Free",    price: "$0",  bullets: ["50 confirmations / mo", "Inbox", "1 seat"],                       current: false, action: "Baseline" },
  { name: "Starter", price: "$19", bullets: ["300 conv / mo", "Automations", "3 seats"],                        current: false, action: "Switch" },
  { name: "Pro",     price: "$49", bullets: ["1,000 conv / mo", "Chatbot", "Campaigns", "10 seats"],            current: true,  action: "Selected" },
  { name: "Scale",   price: "$149",bullets: ["5,000 conv / mo", "Team & Roles", "Priority support", "20 seats"], current: false, action: "Upgrade" },
];

const INVOICES = [
  { date: "2026-08-24", plan: "Pro · Aug",     amount: "$49.00 + $12.30" },
  { date: "2026-07-24", plan: "Pro · Jul",     amount: "$49.00 + $9.80"  },
  { date: "2026-06-24", plan: "Starter · Jun", amount: "$19.00 + $3.20"  },
  { date: "2026-05-24", plan: "Starter · May", amount: "$19.00"          },
];

export default function BillingRoute() {
  return (
    <Page
      title="Billing"
      subtitle="Plan, usage against caps, and Meta conversation cost pass-through."
      backAction={{ url: "/app/settings" }}
      primaryAction={{ content: "Change plan" }}
    >
      <Layout>
        <Layout.Section>
          <InlineStack gap="400" wrap>
            {STATS.map((s) => (
              <Box
                key={s.label}
                background="bg-surface"
                borderColor="border"
                borderWidth="025"
                borderRadius="300"
                padding="500"
                minWidth="220px"
              >
                <BlockStack gap="200">
                  <Text as="span" tone="subdued" variant="bodySm">{s.label}</Text>
                  <Text as="p" variant="heading2xl">{s.value}</Text>
                  <Text as="span" tone="subdued" variant="bodySm">{s.hint}</Text>
                </BlockStack>
              </Box>
            ))}
          </InlineStack>
        </Layout.Section>

        <Layout.Section>
          <BlockStack gap="200">
            <Text as="h2" variant="headingMd">Plans</Text>
            <InlineStack gap="400" wrap>
              {PLANS.map((p) => (
                <Box
                  key={p.name}
                  background="bg-surface"
                  borderColor={p.current ? "border-emphasis" : "border"}
                  borderWidth={p.current ? "050" : "025"}
                  borderRadius="300"
                  padding="500"
                  minWidth="220px"
                >
                  <BlockStack gap="300">
                    <InlineStack align="space-between">
                      <Text as="span" fontWeight="semibold">{p.name}</Text>
                      {p.current ? <Badge tone="success">Current</Badge> : null}
                    </InlineStack>
                    <Text as="p" variant="heading2xl">{p.price}<Text as="span" tone="subdued" variant="bodySm"> / mo</Text></Text>
                    <BlockStack gap="100">
                      {p.bullets.map((b) => (
                        <Text key={b} as="span" tone="subdued" variant="bodySm">• {b}</Text>
                      ))}
                    </BlockStack>
                    <Button variant={p.current ? "primary" : "secondary"} disabled={p.current} fullWidth>
                      {p.action}
                    </Button>
                  </BlockStack>
                </Box>
              ))}
            </InlineStack>
          </BlockStack>
        </Layout.Section>

        <Layout.Section>
          <Card padding="0">
            <Box padding="400" borderBlockEndWidth="025" borderColor="border">
              <Text as="h2" variant="headingMd">Invoices</Text>
            </Box>
            <IndexTable
              resourceName={{ singular: "invoice", plural: "invoices" }}
              itemCount={INVOICES.length}
              selectable={false}
              headings={[
                { title: "Date" },
                { title: "Plan" },
                { title: "Amount" },
                { title: "Status" },
              ]}
            >
              {INVOICES.map((v, i) => (
                <IndexTable.Row id={v.date} key={v.date} position={i}>
                  <IndexTable.Cell><Text as="span" numeric>{v.date}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Text as="span">{v.plan}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Text as="span" numeric>{v.amount}</Text></IndexTable.Cell>
                  <IndexTable.Cell><Badge tone="success">Paid</Badge></IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
