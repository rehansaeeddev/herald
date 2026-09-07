import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  BlockStack,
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
  { label: "Delivered",           value: "15,842",  delta: "▲ 12%" },
  { label: "Read rate",           value: "86.1%",   delta: "▲ 1.4 pp" },
  { label: "Cost per message",    value: "$0.014",  delta: "▼ 8%" },
  { label: "Attributed revenue",  value: "$74,120", delta: "▲ 22%" },
];

const COUNTRIES = [
  { flag: "🇲🇽", name: "Mexico",    rate: "98.9%", bar: 94 },
  { flag: "🇦🇪", name: "UAE",       rate: "98.3%", bar: 92 },
  { flag: "🇵🇰", name: "Pakistan",  rate: "97.6%", bar: 88 },
  { flag: "🇮🇳", name: "India",     rate: "96.4%", bar: 80 },
  { flag: "🇦🇷", name: "Argentina", rate: "95.2%", bar: 74 },
  { flag: "🇧🇷", name: "Brazil",    rate: "94.1%", bar: 68 },
];

export default function AnalyticsRoute() {
  return (
    <Page
      title="Analytics"
      subtitle="What Herald is doing for revenue, delivery and support workload."
      secondaryActions={[
        { content: "Export CSV" },
        { content: "Last 30 days" },
      ]}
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
            <BlockStack gap="400">
              <BlockStack gap="050">
                <Text as="h2" variant="headingMd">Delivery by country</Text>
                <Text as="span" tone="subdued" variant="bodySm">Top 6 · last 30 days</Text>
              </BlockStack>
              <BlockStack gap="300">
                {COUNTRIES.map((c) => (
                  <InlineStack key={c.name} gap="300" blockAlign="center" wrap={false}>
                    <div style={{ minWidth: 140 }}>
                      <Text as="span">{c.flag} {c.name}</Text>
                    </div>
                    <Box background="bg-surface-secondary" borderRadius="100" minWidth="100%">
                      <div style={{ width: `${c.bar}%`, background: "var(--p-color-bg-fill-success)", height: 8, borderRadius: 4 }} />
                    </Box>
                    <div style={{ minWidth: 60, textAlign: "right" }}>
                      <Text as="span" numeric fontWeight="semibold">{c.rate}</Text>
                    </div>
                  </InlineStack>
                ))}
              </BlockStack>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <BlockStack gap="050">
                <Text as="h2" variant="headingMd">Reply rate by hour</Text>
                <Text as="span" tone="subdued" variant="bodySm">America/Mexico_City · weekdays · peak 2p at 46%</Text>
              </BlockStack>
              <Box padding="400" background="bg-surface-secondary" borderRadius="200">
                <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 160 }}>
                  {[10, 20, 30, 40, 55, 70, 92, 88, 75, 60, 45, 32, 20, 10].map((h, i) => (
                    <div
                      key={i}
                      style={{
                        flex: 1,
                        height: `${h}%`,
                        background: i === 6 ? "var(--p-color-bg-fill-info)" : "var(--p-color-bg-fill-success)",
                        borderRadius: 4,
                      }}
                    />
                  ))}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8 }}>
                  {["6a", "8a", "10a", "12p", "2p", "4p", "6p"].map((l) => (
                    <Text key={l} as="span" tone="subdued" variant="bodySm">{l}</Text>
                  ))}
                </div>
              </Box>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
