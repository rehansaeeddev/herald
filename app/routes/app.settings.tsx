import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Badge,
  BlockStack,
  Banner,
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
                Herald never brokers your WhatsApp account — you own the Meta app. We use these three values to send and receive on your behalf.
              </Text>
              <Text as="p" tone="subdued">
                Access tokens will be encrypted at rest with AES-256-GCM and never logged.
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

              <TextField
                label="Phone Number ID"
                value={phoneNumberId}
                onChange={setPhoneNumberId}
                autoComplete="off"
                helpText="Meta Business → WhatsApp → Phone numbers → 'Phone number ID' under your test number."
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
          description="Human agents answer inside these hours. The bot (later) answers 24/7."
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
      </Layout>
    </Page>
  );
}
