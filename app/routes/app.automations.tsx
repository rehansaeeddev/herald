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

const AUTOMATIONS = [
  {
    name: "Order confirmation",
    desc: "Sends a confirmation with order number, total and next steps when an order is placed.",
    trigger: "orders/create",
    status: "live" as const,
    stat: "2,140 sent · 98.4% delivered",
    category: "Transactional",
  },
  {
    name: "Shipping update",
    desc: "Fires when a fulfillment is created — includes tracking URL and carrier.",
    trigger: "fulfillments/create",
    status: "live" as const,
    stat: "1,318 sent · 97.9%",
    category: "Transactional",
  },
  {
    name: "Abandoned cart · Hour 1",
    desc: "Nudge customers who added to cart but didn't check out within 1 hour. Requires opt-in.",
    trigger: "checkout abandoned",
    status: "draft" as const,
    stat: "Approval pending",
    category: "Marketing",
  },
  {
    name: "Delivered · Thanks",
    desc: "Warm follow-up 2h after a shipment marks delivered.",
    trigger: "fulfillment.delivered",
    status: "live" as const,
    stat: "180 sent",
    category: "Transactional",
  },
  {
    name: "Review request · Day 7",
    desc: "Ask for a review a week after delivery. Skip for refunded orders.",
    trigger: "fulfillment.delivered + 7d",
    status: "off" as const,
    stat: "Never run",
    category: "Transactional",
  },
];

const statusTone = { live: "success", draft: "attention", off: undefined } as const;

export default function AutomationsRoute() {
  return (
    <Page
      title="Automations"
      subtitle="Messages that go out on their own when something happens in your store."
      primaryAction={{ content: "New automation", url: "/app/automations/builder" }}
      secondaryActions={[{ content: "Templates library", url: "/app/templates" }]}
    >
      <Layout>
        {AUTOMATIONS.map((a) => (
          <Layout.Section key={a.name}>
            <Card>
              <BlockStack gap="300">
                <InlineStack gap="200" blockAlign="center">
                  {a.status === "live" ? (
                    <Badge tone="success">Live</Badge>
                  ) : a.status === "draft" ? (
                    <Badge tone="attention">Draft</Badge>
                  ) : (
                    <Badge>Off</Badge>
                  )}
                  <Badge>{a.category}</Badge>
                  <div style={{ marginLeft: "auto" }}>
                    <Button size="slim">
                      {a.status === "live" ? "Turn off" : "Turn on"}
                    </Button>
                  </div>
                </InlineStack>
                <Text as="h3" variant="headingMd">{a.name}</Text>
                <Text as="p" tone="subdued">{a.desc}</Text>
                <Text as="span" tone="subdued" variant="bodySm">
                  Trigger: <b>{a.trigger}</b> · {a.stat}
                </Text>
              </BlockStack>
            </Card>
          </Layout.Section>
        ))}
      </Layout>
    </Page>
  );
}
