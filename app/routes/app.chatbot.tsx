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
  Select,
  Tag,
  Text,
  TextField,
} from "@shopify/polaris";
import { useState } from "react";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

export default function ChatbotRoute() {
  const [name, setName] = useState("Ari, the Acme concierge");
  const [tone, setTone] = useState("warm");
  const [prompt, setPrompt] = useState(
    "You are Ari, the concierge for Acme. Answer briefly, in the customer's language. If asked about an order, use the order context provided. Never invent prices, ETAs or discount codes.",
  );
  const [keywords] = useState(["agent", "human", "complaint", "refund"]);

  return (
    <Page
      title="AI Chatbot"
      subtitle="One Claude call per inbound with your store data as context. Hands off to a human on demand."
      primaryAction={{ content: "Test in inbox" }}
      secondaryActions={[{ content: "View logs" }]}
    >
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="200">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingMd">Bot status</Text>
                <Badge tone="success">Live · 214 conversations handled today</Badge>
              </InlineStack>
              <Text as="p" tone="subdued">
                Model: <b>claude-haiku-4-5</b> · avg 720&nbsp;ms · cost this month <b>$4.20</b>
              </Text>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.AnnotatedSection
          title="Persona"
          description="How the bot introduces itself and its tone of voice."
        >
          <Card>
            <Box maxWidth="360px">
              <BlockStack gap="400">
                <TextField
                  label="Bot name"
                  value={name}
                  onChange={setName}
                  autoComplete="off"
                />
                <Select
                  label="Tone"
                  options={[
                    { label: "Warm, concise, first-person", value: "warm" },
                    { label: "Formal", value: "formal" },
                    { label: "Playful", value: "playful" },
                  ]}
                  value={tone}
                  onChange={setTone}
                />
                <TextField
                  label="System prompt"
                  value={prompt}
                  onChange={setPrompt}
                  multiline={4}
                  autoComplete="off"
                  helpText="Token count: 68 · Max 1000"
                />
              </BlockStack>
            </Box>
          </Card>
        </Layout.AnnotatedSection>

        <Layout.AnnotatedSection
          title="Knowledge sources"
          description="What data the bot uses to answer questions."
        >
          <BlockStack gap="300">
            <Card>
              <InlineStack align="space-between" blockAlign="center">
                <BlockStack gap="050">
                  <Text as="span" fontWeight="semibold">Shopify orders & fulfillments</Text>
                  <Text as="span" tone="subdued" variant="bodySm">Live · read-only</Text>
                </BlockStack>
                <Badge tone="success">Active</Badge>
              </InlineStack>
            </Card>
            <Card>
              <InlineStack align="space-between" blockAlign="center">
                <BlockStack gap="050">
                  <Text as="span" fontWeight="semibold">FAQ · Shipping, returns, sizing</Text>
                  <Text as="span" tone="subdued" variant="bodySm">14 answers · synced 2h ago</Text>
                </BlockStack>
                <Badge tone="success">Active</Badge>
              </InlineStack>
            </Card>
            <Card>
              <InlineStack align="space-between" blockAlign="center">
                <BlockStack gap="050">
                  <Text as="span" fontWeight="semibold">Product catalog</Text>
                  <Text as="span" tone="subdued" variant="bodySm">Coming in phase 2</Text>
                </BlockStack>
                <Badge>Off</Badge>
              </InlineStack>
            </Card>
          </BlockStack>
        </Layout.AnnotatedSection>

        <Layout.AnnotatedSection
          title="Human handoff"
          description="Words that trigger a hand-off to a human agent."
        >
          <Card>
            <BlockStack gap="300">
              <InlineStack gap="150" wrap>
                {keywords.map((k) => <Tag key={k}>{k}</Tag>)}
                <Button size="slim">+ Add keyword</Button>
              </InlineStack>
              <Text as="p" tone="subdued" variant="bodySm">
                When a customer types any of these, Ari stops replying and the conversation is
                assigned to whoever is on duty.
              </Text>
            </BlockStack>
          </Card>
        </Layout.AnnotatedSection>

        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <Text as="h2" variant="headingMd">Preview</Text>
              <Box background="bg-surface-secondary" padding="400" borderRadius="200">
                <BlockStack gap="200">
                  <InlineStack align="start">
                    <Box background="bg-surface" padding="300" borderRadius="200" maxWidth="70%">
                      <Text as="p">Hi, when will #1042 arrive?</Text>
                    </Box>
                  </InlineStack>
                  <InlineStack align="end">
                    <Box background="bg-surface-brand" padding="300" borderRadius="200" maxWidth="70%">
                      <Text as="p">Hey Maria! #1042 ships tomorrow and typically reaches CDMX in 2–3 days. I'll ping you as soon as tracking is live.</Text>
                    </Box>
                  </InlineStack>
                  <InlineStack align="start">
                    <Box background="bg-surface" padding="300" borderRadius="200" maxWidth="70%">
                      <Text as="p">Can I switch the color to black?</Text>
                    </Box>
                  </InlineStack>
                  <InlineStack align="end">
                    <Box background="bg-surface-brand" padding="300" borderRadius="200" maxWidth="70%">
                      <Text as="p">Let me check with a human on that — handing you to the team now.</Text>
                    </Box>
                  </InlineStack>
                </BlockStack>
              </Box>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
