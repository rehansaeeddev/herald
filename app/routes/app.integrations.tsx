import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  InlineGrid,
  InlineStack,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";
import { useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { useAppToast } from "../hooks/useAppToast";

type Integration = {
  key: string;
  name: string;
  category: "commerce" | "messaging" | "reviews" | "shipping" | "analytics";
  description: string;
  connected: boolean;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    integrations: [
      { key: "shopify", name: "Shopify", category: "commerce", description: "Orders, customers, fulfillments, discounts.", connected: true },
      { key: "meta", name: "Meta WhatsApp Cloud API", category: "messaging", description: "Send and receive messages on your registered number.", connected: true },
      { key: "klaviyo", name: "Klaviyo", category: "analytics", description: "Push WhatsApp events into your Klaviyo flows.", connected: false },
      { key: "judgeme", name: "Judge.me", category: "reviews", description: "Trigger review request messages after delivery.", connected: false },
      { key: "shipbob", name: "ShipBob", category: "shipping", description: "Get realtime shipment status on your webhook.", connected: false },
      { key: "gorgias", name: "Gorgias", category: "messaging", description: "Two-way sync tickets with your Herald inbox.", connected: false },
      { key: "google_sheets", name: "Google Sheets", category: "analytics", description: "Export every send + reply to a sheet for reporting.", connected: false },
    ] as Integration[],
  };
};

export default function IntegrationsRoute() {
  const { integrations } = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [connections, setConnections] = useState<Record<string, boolean>>(
    Object.fromEntries(integrations.map((i) => [i.key, i.connected])),
  );

  const toggle = (i: Integration) => {
    setConnections((c) => ({ ...c, [i.key]: !c[i.key] }));
    toast.success(
      connections[i.key]
        ? `${i.name} disconnected.`
        : `${i.name} connected. Herald starts syncing in a minute.`,
    );
  };

  return (
    <Page
      title="Integrations"
      subtitle="Connect Herald to the rest of your stack."
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: "Suggest an integration",
        onAction: () =>
          toast.success("Thanks — we'll ping you when we build the next one."),
      }}
    >
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading title="Available" />
                <InlineGrid columns={{ xs: 1, sm: 2, md: 3 }} gap="400">
                  {integrations.map((i) => (
                    <IntegrationCard
                      key={i.key}
                      integration={i}
                      connected={!!connections[i.key]}
                      onToggle={() => toggle(i)}
                    />
                  ))}
                </InlineGrid>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}

function IntegrationCard({
  integration,
  connected,
  onToggle,
}: {
  integration: Integration;
  connected: boolean;
  onToggle: () => void;
}) {
  return (
    <Box
      background="bg-surface"
      borderColor="border"
      borderWidth="025"
      borderRadius="300"
      padding="400"
      width="100%"
    >
      <BlockStack gap="300">
        <InlineStack align="space-between" blockAlign="center">
          <Text as="span" variant="bodyMd" fontWeight="semibold">
            {integration.name}
          </Text>
          {connected ? <Badge tone="success">Connected</Badge> : <Badge>Not connected</Badge>}
        </InlineStack>
        <Text as="p" tone="subdued" variant="bodySm">
          {integration.description}
        </Text>
        <InlineStack gap="150">
          <Badge>{integration.category}</Badge>
          <Button
            onClick={onToggle}
            variant={connected ? "tertiary" : "primary"}
            tone={connected ? "critical" : undefined}
          >
            {connected ? "Disconnect" : "Connect"}
          </Button>
        </InlineStack>
      </BlockStack>
    </Box>
  );
}
