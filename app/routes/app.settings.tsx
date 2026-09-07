import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Badge,
  BlockStack,
  Banner,
  Box,
  Button,
  Card,
  InlineStack,
  Layout,
  Page,
  Text,
  TextField,
} from "@shopify/polaris";
import { useState } from "react";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

const SHORTCUTS = [
  { title: "Team & Roles",  desc: "Who can log in and what they can do",     url: "/app/team" },
  { title: "Billing",       desc: "Plan, usage caps, Meta pass-through",      url: "/app/billing" },
  { title: "Integrations",  desc: "Meta, Shopify, Claude and add-ons",        url: "/app/integrations" },
  { title: "Activity log",  desc: "Every consequential thing that happened",   url: "/app/activity" },
];

export default function SettingsRoute() {
  const [phoneNumberId, setPhoneNumberId] = useState("109247017714");
  const [wabaId, setWabaId] = useState("118820943210985");
  const [token, setToken] = useState("");

  return (
    <Page
      title="Settings"
      subtitle="Store, WhatsApp account, and behavior."
      backAction={{ url: "/app" }}
    >
      <Layout>
        <Layout.AnnotatedSection
          title="WhatsApp connection"
          description={
            <BlockStack gap="200">
              <Text as="p" tone="subdued">
                Herald never brokers your WhatsApp account — you own the Meta app.
              </Text>
              <Text as="p" tone="subdued">
                Access tokens are encrypted at rest with AES-256-GCM.
              </Text>
            </BlockStack>
          }
        >
          <Card>
            <BlockStack gap="400">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingMd">Meta WhatsApp Cloud API</Text>
                <Badge tone="success">Connected · +1 415 555 0114</Badge>
              </InlineStack>

              <Banner tone="info" title="Demo mode">
                <p>This page is a UI preview. Nothing is saved or sent to Meta yet.</p>
              </Banner>

              <Box maxWidth="360px">
                <BlockStack gap="400">
                  <TextField
                    label="Phone Number ID"
                    value={phoneNumberId}
                    onChange={setPhoneNumberId}
                    autoComplete="off"
                    helpText="Meta Business → WhatsApp → Phone numbers → 'Phone number ID'"
                  />
                  <TextField
                    label="WhatsApp Business Account ID (WABA)"
                    value={wabaId}
                    onChange={setWabaId}
                    autoComplete="off"
                  />
                  <TextField
                    label="Permanent access token"
                    value={token}
                    onChange={setToken}
                    autoComplete="off"
                    type="password"
                    placeholder="EAAJ… (never share this)"
                    helpText="Create one under System Users in Meta Business Manager."
                  />
                </BlockStack>
              </Box>

              <InlineStack gap="200">
                <Button>Test connection</Button>
                <Button variant="primary">Save</Button>
                <Button tone="critical" variant="tertiary">Disconnect</Button>
              </InlineStack>
            </BlockStack>
          </Card>
        </Layout.AnnotatedSection>

        <Layout.AnnotatedSection
          title="Business hours"
          description="Human agents answer inside these hours. The bot answers 24/7."
        >
          <Card>
            <BlockStack gap="200">
              {["Mon–Fri", "Sat", "Sun"].map((d) => (
                <InlineStack key={d} align="space-between" blockAlign="center">
                  <Text as="span">{d}</Text>
                  <Text as="span" tone="subdued">
                    {d === "Mon–Fri" ? "09:00 – 19:00" : "Closed"}
                  </Text>
                </InlineStack>
              ))}
            </BlockStack>
          </Card>
        </Layout.AnnotatedSection>

        <Layout.AnnotatedSection
          title="Workspace"
          description="People, billing, integrations, and the audit trail."
        >
          <BlockStack gap="300">
            {SHORTCUTS.map((s) => (
              <Card key={s.title}>
                <InlineStack align="space-between" blockAlign="center">
                  <BlockStack gap="050">
                    <Text as="h3" variant="headingSm">{s.title}</Text>
                    <Text as="span" tone="subdued" variant="bodySm">{s.desc}</Text>
                  </BlockStack>
                  <Button url={s.url}>Open</Button>
                </InlineStack>
              </Card>
            ))}
          </BlockStack>
        </Layout.AnnotatedSection>
      </Layout>
    </Page>
  );
}
