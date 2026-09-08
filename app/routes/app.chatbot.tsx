import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  Banner,
  BlockStack,
  Button,
  Card,
  ChoiceList,
  InlineStack,
  Layout,
  Link,
  Page,
  Select,
  Text,
  TextField,
} from "@shopify/polaris";
import { useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { WhatsAppPreview } from "../components/WhatsAppPreview";
import type { PreviewMessage } from "../components/WhatsAppPreview";
import { useAppToast } from "../hooks/useAppToast";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    catalog: { synced: true, count: 456 },
    faqs: { synced: true, count: 12 },
    customDocs: { count: 0 },
  };
};

const TONES = [
  { label: "Friendly", value: "friendly" },
  { label: "Professional", value: "professional" },
  { label: "Playful", value: "playful" },
  { label: "Concise", value: "concise" },
];

const LANGUAGES = [
  { label: "English", value: "en" },
  { label: "Urdu", value: "ur" },
  { label: "Arabic", value: "ar" },
  { label: "Spanish", value: "es" },
];

const ROLES = [
  { key: "sales", label: "Sales", detail: "Product Q&A, size, shipping, upsell." },
  { key: "support", label: "Support", detail: "Returns, refunds, order status." },
  { key: "hybrid", label: "Hybrid", detail: "Both — handoff to a human when unsure." },
];

export default function ChatbotRoute() {
  const { catalog, faqs, customDocs } = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [enabled, setEnabled] = useState(true);
  const [botName, setBotName] = useState("Herald Assistant");
  const [tone, setTone] = useState("friendly");
  const [language, setLanguage] = useState("en");
  const [role, setRole] = useState("hybrid");
  const [systemPrompt, setSystemPrompt] = useState(
    "You are a helpful product assistant for Oveelab. Be friendly and concise. If you cannot help, offer to connect the customer with a human agent.",
  );
  const [dataAccess, setDataAccess] = useState<string[]>(["orders", "shipping"]);
  const [escalateOnAsk, setEscalateOnAsk] = useState(true);
  const [escalateOnFail, setEscalateOnFail] = useState(true);

  const previewMessages = useMemo<PreviewMessage[]>(() => {
    const greeting =
      tone === "playful"
        ? "Hey hey! What can I help you find today? 👋"
        : tone === "professional"
          ? "Hello, how can I assist you today?"
          : tone === "concise"
            ? "Hi. How can I help?"
            : "Hi there! How can I help you today?";
    return [
      { from: "customer", text: "Do you ship internationally?", time: "2:15 PM" },
      { from: "business", text: greeting, time: "2:15 PM" },
      {
        from: "business",
        text: "Yes — we ship to 40+ countries. Delivery takes 5–9 business days. Want a shipping quote for your country?",
        time: "2:15 PM",
      },
      { from: "customer", text: "Pakistan please", time: "2:16 PM" },
      { from: "business", text: "Shipping to Pakistan is $4.99, free over $60. 🎉", time: "2:16 PM" },
    ];
  }, [tone]);

  const save = (label: string) => toast.success(`${label} saved.`);

  return (
    <Page
      title="AI Chatbot"
      subtitle="Answer common questions 24/7. Hands off to a human when it can't."
      backAction={{ content: "Dashboard", url: "/app" }}
      titleMetadata={<Badge tone={enabled ? "success" : undefined}>{enabled ? "Active" : "Paused"}</Badge>}
      primaryAction={{
        content: "Save changes",
        onAction: () => save("Chatbot settings"),
      }}
      secondaryActions={[
        {
          content: "Test chatbot",
          onAction: () => toast.success("Opening a test conversation in the Inbox."),
        },
        {
          content: enabled ? "Pause" : "Activate",
          onAction: () => {
            setEnabled((e) => !e);
            toast.success(enabled ? "Chatbot paused." : "Chatbot activated.");
          },
        },
      ]}
    >
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <SectionHeading
                title="Configuration"
                subtitle="How the bot introduces itself and what tone it uses."
              />
              <TextField
                label="Bot name"
                autoComplete="off"
                value={botName}
                onChange={setBotName}
                helpText="Customers see this in the first message."
              />
              <InlineStack gap="400" wrap>
                <div style={{ minWidth: 220, flex: 1 }}>
                  <Select label="Tone" value={tone} options={TONES} onChange={setTone} />
                </div>
                <div style={{ minWidth: 220, flex: 1 }}>
                  <Select label="Language" value={language} options={LANGUAGES} onChange={setLanguage} />
                </div>
              </InlineStack>
              <BlockStack gap="150">
                <Text as="span" variant="bodyMd" fontWeight="semibold">
                  Role
                </Text>
                <InlineStack gap="200" wrap>
                  {ROLES.map((r) => (
                    <RolePill
                      key={r.key}
                      selected={role === r.key}
                      label={r.label}
                      detail={r.detail}
                      onSelect={() => setRole(r.key)}
                    />
                  ))}
                </InlineStack>
              </BlockStack>
              <TextField
                label="System prompt"
                autoComplete="off"
                multiline={4}
                value={systemPrompt}
                onChange={setSystemPrompt}
                helpText="Anchors every reply. Change it if your brand voice shifts."
                maxLength={800}
                showCharacterCount
              />
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <SectionHeading
                title="Knowledge base"
                subtitle="What the bot knows about your store."
              />
              <KBRow
                statusLabel={catalog.synced ? "Synced" : "Not synced"}
                statusTone={catalog.synced ? "success" : undefined}
                label="Product catalog from Shopify"
                right={
                  <InlineStack gap="200">
                    <Text as="span" tone="subdued" variant="bodySm">
                      {catalog.count} products
                    </Text>
                    <Button variant="plain" onClick={() => toast.success("Re-sync started.")}>
                      Re-sync
                    </Button>
                  </InlineStack>
                }
              />
              <KBRow
                statusLabel={faqs.synced ? "Synced" : "Empty"}
                statusTone={faqs.synced ? "success" : undefined}
                label="FAQs"
                right={
                  <InlineStack gap="200">
                    <Text as="span" tone="subdued" variant="bodySm">
                      {faqs.count} answers
                    </Text>
                    <Link url="/app/settings" removeUnderline>
                      Edit
                    </Link>
                  </InlineStack>
                }
              />
              <KBRow
                statusLabel="Optional"
                label="Custom documents (PDF, TXT)"
                right={
                  <InlineStack gap="200">
                    <Text as="span" tone="subdued" variant="bodySm">
                      {customDocs.count} uploaded
                    </Text>
                    <Button variant="plain" onClick={() => toast.success("Upload dialog opens next.")}>
                      Upload
                    </Button>
                  </InlineStack>
                }
              />
              <ChoiceList
                allowMultiple
                title="Customer data the bot can see"
                choices={[
                  { label: "Order history", value: "orders" },
                  { label: "Shipping status", value: "shipping" },
                  { label: "Returns", value: "returns" },
                ]}
                selected={dataAccess}
                onChange={setDataAccess}
              />
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section variant="oneThird">
          <BlockStack gap="500">
            <Card>
              <BlockStack gap="400">
                <SectionHeading title="Human handoff" />
                <HandoffRow
                  label="Escalate when customer asks for an agent"
                  on={escalateOnAsk}
                  onToggle={() => setEscalateOnAsk((v) => !v)}
                />
                <HandoffRow
                  label="Escalate after 2 failed answers"
                  on={escalateOnFail}
                  onToggle={() => setEscalateOnFail((v) => !v)}
                />
                <Banner tone="info">
                  <p>Escalated threads land in Inbox, unassigned, with the bot's transcript.</p>
                </Banner>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="300">
                <SectionHeading
                  title="Preview"
                  subtitle="Rendered live with your current tone & prompt."
                />
                <WhatsAppPreview messages={previewMessages} />
                <Button
                  variant="tertiary"
                  onClick={() => toast.success("Preview refreshed.")}
                >
                  Refresh preview
                </Button>
              </BlockStack>
            </Card>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

function RolePill({
  selected,
  label,
  detail,
  onSelect,
}: {
  selected: boolean;
  label: string;
  detail: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      style={{
        all: "unset",
        cursor: "pointer",
        display: "block",
        padding: "12px 16px",
        borderRadius: 8,
        border: `1px solid var(--p-color-border${selected ? "-emphasis" : ""})`,
        borderWidth: selected ? 2 : 1,
        background: "var(--p-color-bg-surface)",
        minWidth: 200,
      }}
    >
      <BlockStack gap="050" inlineAlign="start">
        <Text as="span" variant="bodyMd" fontWeight="semibold">
          {label}
        </Text>
        <Text as="span" tone="subdued" variant="bodySm">
          {detail}
        </Text>
      </BlockStack>
    </button>
  );
}

function KBRow({
  statusLabel,
  statusTone,
  label,
  right,
}: {
  statusLabel: string;
  statusTone?: "success" | "info" | "critical" | "attention";
  label: string;
  right: React.ReactNode;
}) {
  return (
    <InlineStack align="space-between" blockAlign="center" gap="300" wrap={false}>
      <InlineStack gap="200" blockAlign="center">
        <Badge tone={statusTone}>{statusLabel}</Badge>
        <Text as="span" variant="bodyMd">
          {label}
        </Text>
      </InlineStack>
      {right}
    </InlineStack>
  );
}

function HandoffRow({
  label,
  on,
  onToggle,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <InlineStack align="space-between" blockAlign="center" gap="300">
      <Text as="span" variant="bodyMd">
        {label}
      </Text>
      <Button pressed={on} onClick={onToggle} size="slim">
        {on ? "On" : "Off"}
      </Button>
    </InlineStack>
  );
}
