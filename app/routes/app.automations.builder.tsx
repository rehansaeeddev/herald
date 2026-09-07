import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Badge,
  BlockStack,
  Box,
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

const BLOCKS = [
  { icon: "▶", label: "Trigger" },
  { icon: "⏲", label: "Wait" },
  { icon: "✉", label: "Send message" },
  { icon: "⤴", label: "Branch" },
  { icon: "✓", label: "Condition" },
  { icon: "🏷", label: "Add tag" },
  { icon: "👤", label: "Assign agent" },
];

function Node({ kind, title, desc, tone }: { kind: string; title: string; desc: string; tone?: "trigger" }) {
  return (
    <Box
      background="bg-surface"
      borderColor={tone === "trigger" ? "border-success" : "border"}
      borderWidth={tone === "trigger" ? "050" : "025"}
      borderRadius="300"
      padding="400"
      minWidth="280px"
    >
      <BlockStack gap="150">
        <InlineStack gap="200" blockAlign="center">
          <Badge tone={tone === "trigger" ? "success" : undefined}>{kind}</Badge>
        </InlineStack>
        <Text as="h3" variant="headingSm">{title}</Text>
        <Text as="p" tone="subdued" variant="bodySm">{desc}</Text>
      </BlockStack>
    </Box>
  );
}

function Edge() {
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "8px 0" }}>
      <div style={{ width: 2, height: 32, background: "var(--p-color-border)" }} />
    </div>
  );
}

export default function BuilderRoute() {
  return (
    <Page
      title="Abandoned cart · sequence"
      subtitle="Trigger → wait → message → branch on reply. Draft."
      backAction={{ url: "/app/automations" }}
      primaryAction={{ content: "Publish" }}
      secondaryActions={[
        { content: "Test run" },
        { content: "Save draft" },
      ]}
    >
      <Layout>
        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">Blocks</Text>
              <BlockStack gap="150">
                {BLOCKS.map((b) => (
                  <InlineStack key={b.label} gap="200" blockAlign="center">
                    <div
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 6,
                        background: "var(--p-color-bg-surface-secondary)",
                        display: "grid",
                        placeItems: "center",
                        border: "1px solid var(--p-color-border)",
                      }}
                    >
                      {b.icon}
                    </div>
                    <Text as="span">{b.label}</Text>
                  </InlineStack>
                ))}
              </BlockStack>
              <Text as="p" tone="subdued" variant="bodySm">
                Drag onto the canvas to add.
              </Text>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: 16 }}>
              <Node
                kind="▶ Trigger"
                title="Cart abandoned"
                desc="Fires when a checkout has been idle for 1 hour and total > $30."
                tone="trigger"
              />
              <Edge />
              <Node
                kind="⏲ Wait"
                title="Wait 1 hour"
                desc="Skip if the order completes in the meantime."
              />
              <Edge />
              <Node
                kind="✉ Send template"
                title="abandoned_cart_h1"
                desc={'"Left something behind? Your cart is waiting — {{cart_url}}"'}
              />
              <Edge />

              <div style={{ display: "flex", gap: 40, alignItems: "flex-start", marginTop: 8 }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <Badge tone="info">If replied within 24h</Badge>
                  <div style={{ marginTop: 12 }}>
                    <Node
                      kind="👤 Route"
                      title="Assign to Inbox"
                      desc="Human takes over inside the 24h window."
                    />
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <Badge tone="attention">If no reply</Badge>
                  <div style={{ marginTop: 12 }}>
                    <Node
                      kind="⏲ Wait 22h"
                      title="Then follow-up"
                      desc="Second nudge with a small discount code."
                    />
                  </div>
                  <Edge />
                  <Node
                    kind="✉ Send template"
                    title="abandoned_cart_h23"
                    desc={'"Here\'s 10% off if you check out today: SAVE10"'}
                  />
                </div>
              </div>
            </div>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
