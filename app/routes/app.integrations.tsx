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

type Status = "connected" | "available";

const INTEGRATIONS: {
  letter: string; name: string; desc: string; status: Status; meta: string;
}[] = [
  { letter: "M", name: "Meta WhatsApp Cloud API", desc: "Sends & receives messages",   status: "connected", meta: "Phone ID 1092…7714 · Token rotated 18d ago" },
  { letter: "S", name: "Shopify",                 desc: "Orders, fulfillments, customers", status: "connected", meta: "acme.myshopify.com · 6 webhooks" },
  { letter: "C", name: "Claude",                  desc: "Powers the AI chatbot",       status: "connected", meta: "Model claude-haiku-4-5" },
  { letter: "K", name: "Klaviyo",                 desc: "Sync contacts & consent",     status: "available", meta: "Sync tags, opt-ins, segments" },
  { letter: "S", name: "Slack",                   desc: "Ping a channel on new replies", status: "available", meta: "One-click via Slack app" },
  { letter: "Z", name: "Zapier",                  desc: "Route events anywhere",       status: "available", meta: "Triggers on send, reply, failure" },
];

export default function IntegrationsRoute() {
  return (
    <Page
      title="Integrations"
      subtitle="What Herald talks to. Meta and Shopify are required; everything else is optional."
      backAction={{ url: "/app/settings" }}
    >
      <Layout>
        {INTEGRATIONS.map((it) => (
          <Layout.Section key={it.name}>
            <Card>
              <InlineStack align="space-between" blockAlign="center" wrap={false}>
                <InlineStack gap="300" blockAlign="center">
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 8,
                      background: "var(--p-color-bg-surface-secondary)",
                      display: "grid",
                      placeItems: "center",
                      fontWeight: 700,
                      border: "1px solid var(--p-color-border)",
                    }}
                  >
                    {it.letter}
                  </div>
                  <BlockStack gap="050">
                    <Text as="h3" variant="headingMd">{it.name}</Text>
                    <Text as="span" tone="subdued" variant="bodySm">{it.desc}</Text>
                    <Text as="span" tone="subdued" variant="bodySm">{it.meta}</Text>
                  </BlockStack>
                </InlineStack>
                <InlineStack gap="200" blockAlign="center">
                  {it.status === "connected" ? (
                    <Badge tone="success">Connected</Badge>
                  ) : (
                    <Badge>Available</Badge>
                  )}
                  <Button size="slim" variant={it.status === "connected" ? "secondary" : "primary"}>
                    {it.status === "connected" ? "Manage" : "Connect"}
                  </Button>
                </InlineStack>
              </InlineStack>
            </Card>
          </Layout.Section>
        ))}
      </Layout>
    </Page>
  );
}
