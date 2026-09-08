import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  DataTable,
  InlineGrid,
  InlineStack,
  Layout,
  Page,
  Select,
  Text,
} from "@shopify/polaris";
import { useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { StatTile } from "../components/StatTile";
import { useAppToast } from "../hooks/useAppToast";

const RANGES = [
  { label: "Last 7 days", value: "7d" },
  { label: "Last 30 days", value: "30d" },
  { label: "Last 90 days", value: "90d" },
  { label: "Year to date", value: "ytd" },
];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    summary: {
      "7d": { sent: "4,128", delivered: "98.4%", read: "72.1%", replied: "31.2%", revenue: "$18,340", conversations: "612" },
      "30d": { sent: "17,842", delivered: "98.1%", read: "70.4%", replied: "29.8%", revenue: "$71,204", conversations: "2,514" },
      "90d": { sent: "51,204", delivered: "97.9%", read: "69.1%", replied: "28.2%", revenue: "$208,120", conversations: "6,881" },
      "ytd": { sent: "144,220", delivered: "97.8%", read: "68.6%", replied: "27.5%", revenue: "$582,940", conversations: "18,502" },
    },
    automations: [
      ["Order confirmation", "2,140", "98.9%", "82.1%", "24.5%", "$4,120"],
      ["Shipping update", "1,318", "98.7%", "78.4%", "16.9%", "$—"],
      ["Abandoned cart · H1", "402", "98.1%", "71.2%", "38.4%", "$8,420"],
      ["Abandoned cart · H12", "168", "97.9%", "64.1%", "43.1%", "$4,610"],
      ["Delivered thanks", "180", "99.2%", "88.6%", "22.7%", "$—"],
      ["Review request", "88", "98.4%", "70.2%", "12.4%", "$1,190"],
    ],
    topTemplates: [
      ["order_confirmation_v2", "2,456", "Approved"],
      ["shipping_update", "1,234", "Approved"],
      ["abandoned_cart_reminder", "402", "Approved"],
      ["abandoned_cart_discount", "168", "Approved"],
      ["review_request_v1", "88", "Approved"],
    ],
    conversationsBy: [
      ["Bot resolved", "412", "67.3%"],
      ["Handed to agent", "148", "24.2%"],
      ["Still open", "52", "8.5%"],
    ],
  };
};

export default function AnalyticsRoute() {
  const data = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [range, setRange] = useState<keyof typeof data.summary>("7d");
  const summary = useMemo(() => data.summary[range], [data.summary, range]);

  return (
    <Page
      title="Analytics"
      subtitle="Send performance, revenue attribution and conversation health."
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: "Export CSV",
        onAction: () => toast.success("Export queued — you'll get an email when it's ready."),
      }}
      secondaryActions={[
        { content: "Share report", onAction: () => toast.success("Share link copied.") },
      ]}
    >
      <BlockStack gap="500">
        <Card>
          <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
            <SectionHeading title="Date range" subtitle="All numbers below scoped to this window." />
            <div style={{ minWidth: 240 }}>
              <Select
                label="Range"
                labelHidden
                value={range}
                options={RANGES}
                onChange={(v) => setRange(v as typeof range)}
              />
            </div>
          </InlineStack>
        </Card>

        <Layout>
          <Layout.Section>
            <InlineGrid columns={{ xs: 1, sm: 2, md: 3 }} gap="400">
              <StatTile label="Messages sent" value={summary.sent} tone="success" hint="▲ vs previous window" />
              <StatTile label="Delivery rate" value={summary.delivered} tone="success" />
              <StatTile label="Read rate" value={summary.read} />
              <StatTile label="Reply rate" value={summary.replied} tone="success" />
              <StatTile label="Revenue influenced" value={summary.revenue} tone="success" href="#" />
              <StatTile label="Conversations" value={summary.conversations} />
            </InlineGrid>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Performance by automation"
                  subtitle="Attribution uses a 7-day click / 24-hour view window."
                  action={
                    <Button
                      variant="plain"
                      onClick={() => toast.success("Column customization coming next.")}
                    >
                      Customize columns
                    </Button>
                  }
                />
                <DataTable
                  columnContentTypes={["text", "numeric", "numeric", "numeric", "numeric", "numeric"]}
                  headings={["Automation", "Sent", "Delivered", "Read", "Reply rate", "Revenue"]}
                  rows={data.automations}
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section variant="oneHalf">
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Top templates"
                  subtitle="By sends in this window."
                  action={<Button url="/app/templates" variant="plain">Manage</Button>}
                />
                <DataTable
                  columnContentTypes={["text", "numeric", "text"]}
                  headings={["Template", "Sent", "Status"]}
                  rows={data.topTemplates}
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section variant="oneHalf">
            <Card>
              <BlockStack gap="400">
                <SectionHeading title="Conversation resolution" subtitle="Who's closing threads." />
                <BlockStack gap="200">
                  {data.conversationsBy.map(([label, count, pct]) => (
                    <InlineStack key={label} align="space-between" blockAlign="center">
                      <InlineStack gap="200" blockAlign="center">
                        <Badge>{pct}</Badge>
                        <Text as="span" variant="bodyMd">{label}</Text>
                      </InlineStack>
                      <Text as="span" tone="subdued" variant="bodySm" numeric>{count}</Text>
                    </InlineStack>
                  ))}
                </BlockStack>
                <Box paddingBlockStart="200">
                  <Text as="p" tone="subdued" variant="bodySm">
                    Bot resolution rate hasn't dropped below 65% for the last 30 days.
                    Consider expanding the FAQ knowledge base to push it higher.
                  </Text>
                </Box>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
