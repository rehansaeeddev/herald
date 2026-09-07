import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Avatar,
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  Divider,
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

const CONVS = [
  { id: 1, name: "Maria López",     snip: "Hola! When will my order arrive?",     when: "14:22", unread: true,  active: true },
  { id: 2, name: "Ahmed Khan",      snip: "Great, thanks for the quick reply!",   when: "13:47", unread: false, active: false },
  { id: 3, name: "Sofia Ramírez",   snip: "Perfect — thanks for the size chart",  when: "13:12", unread: false, active: false },
  { id: 4, name: "Rahul Patel",     snip: "Need to change my delivery address",   when: "12:04", unread: true,  active: false },
  { id: 5, name: "Layla Mansour",   snip: "Delivered! Loved the packaging.",      when: "10:38", unread: false, active: false },
  { id: 6, name: "Jorge Díaz",      snip: "You: Your order #1029 has shipped 📦", when: "Wed",   unread: false, active: false },
  { id: 7, name: "Fatima Siddiqui", snip: "Is COD available for Karachi?",        when: "Tue",   unread: false, active: false },
];

const MESSAGES = [
  { from: "them", text: "🎉 Hi Maria, thanks for your order at Acme! Your order #1042 for $78.40 is confirmed.", time: "14:04", kind: "template" },
  { from: "them", text: "Hola! When will my order arrive? I ordered yesterday.", time: "14:22", kind: "in" },
  { from: "them", text: "Also can I change the color to black?", time: "14:22", kind: "in" },
  { from: "you",  text: "Hi Maria — your order ships tomorrow morning and usually takes 2–3 days to CDMX. Checking on the color swap now.", time: "14:25", kind: "out" },
];

export default function InboxRoute() {
  const [reply, setReply] = useState("");
  return (
    <Page
      title="Inbox"
      subtitle="Every customer reply lands here. Free-form replies within a 24-hour window."
      primaryAction={{ content: "New conversation" }}
      secondaryActions={[{ content: "Assign" }]}
    >
      <Layout>
        {/* Conversation list */}
        <Layout.Section variant="oneThird">
          <Card padding="0">
            <Box padding="400" borderBlockEndWidth="025" borderColor="border">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingMd">Conversations</Text>
                <Badge>128</Badge>
              </InlineStack>
            </Box>
            <Box padding="300" borderBlockEndWidth="025" borderColor="border">
              <InlineStack gap="150" wrap={false}>
                <Badge tone="info">All</Badge>
                <Badge>Unread</Badge>
                <Badge>Mine</Badge>
              </InlineStack>
            </Box>
            <BlockStack gap="0">
              {CONVS.map((c) => (
                <Box
                  key={c.id}
                  padding="300"
                  background={c.active ? "bg-surface-active" : "bg-surface"}
                  borderBlockEndWidth="025"
                  borderColor="border"
                >
                  <InlineStack gap="300" blockAlign="start" wrap={false}>
                    <Avatar customer name={c.name} size="sm" />
                    <BlockStack gap="050">
                      <Text as="span" fontWeight="semibold">{c.name}</Text>
                      <Text as="span" tone="subdued" variant="bodySm" truncate>{c.snip}</Text>
                    </BlockStack>
                    <Box>
                      <BlockStack gap="100" inlineAlign="end">
                        <Text as="span" tone="subdued" variant="bodySm">{c.when}</Text>
                        {c.unread ? <Badge tone="info" size="small">·</Badge> : null}
                      </BlockStack>
                    </Box>
                  </InlineStack>
                </Box>
              ))}
            </BlockStack>
          </Card>
        </Layout.Section>

        {/* Thread */}
        <Layout.Section>
          <Card padding="0">
            <Box padding="400" borderBlockEndWidth="025" borderColor="border">
              <InlineStack align="space-between" blockAlign="center">
                <InlineStack gap="300" blockAlign="center">
                  <Avatar customer name="Maria López" />
                  <BlockStack gap="050">
                    <Text as="span" fontWeight="semibold">Maria López</Text>
                    <Text as="span" tone="subdued" variant="bodySm">+52 55 8234 4712 · Mexico City</Text>
                  </BlockStack>
                </InlineStack>
                <Badge tone="success">Within 24h window</Badge>
              </InlineStack>
            </Box>

            <Box padding="500" background="bg-surface-secondary">
              <BlockStack gap="300">
                <InlineStack align="center">
                  <Badge>Today · Sep 7</Badge>
                </InlineStack>
                {MESSAGES.map((m, i) => (
                  <InlineStack key={i} align={m.from === "you" ? "end" : "start"}>
                    <Box
                      background={m.kind === "template" ? "bg-surface-warning" : m.from === "you" ? "bg-surface-brand" : "bg-surface"}
                      padding="300"
                      borderRadius="200"
                      borderColor="border"
                      borderWidth="025"
                      maxWidth="70%"
                    >
                      <BlockStack gap="100">
                        <Text as="p">{m.text}</Text>
                        <Text as="span" tone="subdued" variant="bodySm">
                          {m.time}{m.kind === "template" ? " · template" : ""}{m.from === "you" ? " · Numan" : ""}
                        </Text>
                      </BlockStack>
                    </Box>
                  </InlineStack>
                ))}
              </BlockStack>
            </Box>

            <Divider />
            <Box padding="400">
              <BlockStack gap="300">
                <Text as="span" tone="subdued" variant="bodySm">
                  <b>23h 12m</b> left in the customer-service window · free-form replies allowed
                </Text>
                <InlineStack gap="200" blockAlign="center">
                  <Box minWidth="100%">
                    <TextField
                      label=""
                      labelHidden
                      value={reply}
                      onChange={setReply}
                      placeholder="Write a reply…"
                      autoComplete="off"
                      connectedRight={<Button variant="primary">Send</Button>}
                    />
                  </Box>
                </InlineStack>
              </BlockStack>
            </Box>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
