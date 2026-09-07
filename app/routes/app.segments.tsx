import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Badge,
  BlockStack,
  Button,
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

const SEGMENTS = [
  { name: "VIP",              rule: "Spend > $500 in last 90 days",       count: 214,  tone: "success" as const },
  { name: "GCC · opted-in",   rule: "Country in AE, SA, KW · Marketing OK", count: 1240, tone: "success" as const },
  { name: "Lapsed > 60d",     rule: "Last order > 60 days ago",            count: 388,  tone: "attention" as const },
  { name: "Waitlist · ivory", rule: "Tagged waitlist_ivory",                count: 68,   tone: "info" as const },
  { name: "New this week",    rule: "First order this week",                count: 42,   tone: "info" as const },
];

export default function SegmentsRoute() {
  return (
    <Page
      title="Segments"
      subtitle="Filter contacts into audiences for campaigns and automations."
      backAction={{ url: "/app/contacts" }}
      primaryAction={{ content: "New segment" }}
    >
      <Layout>
        {SEGMENTS.map((s) => (
          <Layout.Section key={s.name}>
            <Card>
              <InlineStack align="space-between" blockAlign="center" wrap={false}>
                <BlockStack gap="150">
                  <InlineStack gap="200" blockAlign="center">
                    <Text as="h3" variant="headingMd">{s.name}</Text>
                    <Badge tone={s.tone}>{`${s.count.toLocaleString()} contacts`}</Badge>
                  </InlineStack>
                  <Text as="p" tone="subdued" variant="bodySm">
                    Rule: {s.rule}
                  </Text>
                </BlockStack>
                <InlineStack gap="200">
                  <Button size="slim">Edit</Button>
                  <Button size="slim" variant="primary">Use in campaign</Button>
                </InlineStack>
              </InlineStack>
            </Card>
          </Layout.Section>
        ))}
      </Layout>
    </Page>
  );
}
