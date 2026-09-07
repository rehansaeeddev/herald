import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Badge,
  BlockStack,
  Banner,
  Box,
  Card,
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
  { label: "Messages sent",       value: "4,128",   delta: "▲ 18% vs prev." },
  { label: "Delivery rate",       value: "98.4%",   delta: "▲ 0.6 pp" },
  { label: "Reply rate",          value: "31.2%",   delta: "▼ 2.1 pp" },
  { label: "Revenue influenced",  value: "$18,340", delta: "▲ 24% vs prev." },
];

const ACTIVITY = [
  { text: "Order confirmation sent to Maria López for #1042",       when: "2m",  tone: "success" as const },
  { text: "Ahmed Khan replied — moved to Inbox",                    when: "7m",  tone: "info" as const },
  { text: "Shipping update sent for #1039 · delivered",             when: "18m", tone: "success" as const },
  { text: "Template order_confirmation_v2 approved by Meta",        when: "1h",  tone: "attention" as const },
  { text: "Send failed for #1031 · number not on WhatsApp",         when: "2h",  tone: "critical" as const },
  { text: "Automation Abandoned cart · Hour 1 triggered 6 times",   when: "3h",  tone: "success" as const },
];

export default function DashboardRoute() {
  return (
    <Page
      title="Good afternoon, Numan."
      subtitle="Here's what's moving on acme.myshopify.com — last 7 days."
      primaryAction={{ content: "Send test" }}
      secondaryActions={[{ content: "Last 7 days" }]}
    >
      <Layout>
        <Layout.Section>
          <Banner
            title="WhatsApp connected · +1 415 555 0114"
            tone="success"
            action={{ content: "Open settings", url: "/app/settings" }}
          >
            <p>Order confirmations are live. Everything below is example data — hook it up in Settings.</p>
          </Banner>
        </Layout.Section>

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
                  <Text as="span" tone={s.delta.startsWith("▲") ? "success" : "critical"} variant="bodySm">
                    {s.delta}
                  </Text>
                </BlockStack>
              </Box>
            ))}
          </InlineStack>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <InlineStack align="space-between">
                <Text as="h2" variant="headingMd">Recent activity</Text>
                <Text as="span" tone="subdued" variant="bodySm">Latest sends, replies and events</Text>
              </InlineStack>
              <BlockStack gap="200">
                {ACTIVITY.map((a, i) => (
                  <InlineStack key={i} gap="300" align="space-between" blockAlign="center">
                    <InlineStack gap="300" blockAlign="center">
                      <Badge tone={a.tone}>·</Badge>
                      <Text as="span">{a.text}</Text>
                    </InlineStack>
                    <Text as="span" tone="subdued" variant="bodySm">{a.when}</Text>
                  </InlineStack>
                ))}
              </BlockStack>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
