import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  ChoiceList,
  InlineStack,
  Layout,
  Page,
  Select,
  Tag,
  Text,
  TextField,
} from "@shopify/polaris";
import { useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { WhatsAppPreview } from "../components/WhatsAppPreview";
import { useAppToast } from "../hooks/useAppToast";

const TRIGGERS = [
  { label: "Cart abandoned", value: "cart_abandoned" },
  { label: "Order placed", value: "order_placed" },
  { label: "Order fulfilled", value: "order_fulfilled" },
  { label: "Order delivered", value: "order_delivered" },
  { label: "Back in stock", value: "back_in_stock" },
  { label: "Customer tagged VIP", value: "tagged_vip" },
];

const DELAYS = [
  { label: "Immediately", value: "0" },
  { label: "After 30 minutes", value: "30m" },
  { label: "After 1 hour", value: "1h" },
  { label: "After 6 hours", value: "6h" },
  { label: "After 12 hours", value: "12h" },
  { label: "After 24 hours", value: "24h" },
];

const TEMPLATES = [
  { label: "Abandoned cart — Reminder", value: "abandoned_cart_reminder" },
  { label: "Abandoned cart — 10% off", value: "abandoned_cart_discount" },
  { label: "Abandoned cart — Final chance", value: "abandoned_cart_final" },
  { label: "Order confirmation", value: "order_confirmation" },
  { label: "Shipping update", value: "shipping_update" },
];

const SEGMENTS = [
  { label: "VIP customers", value: "vip" },
  { label: "First-time buyers", value: "first_time" },
  { label: "Cart value > $50", value: "high_value" },
  { label: "Repeat buyers (3+)", value: "repeat" },
];

type MessageStep = {
  id: string;
  template: string;
  delay: string;
  body: string;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

export default function AutomationBuilderRoute() {
  const toast = useAppToast();
  useLoaderData<typeof loader>();

  const [name, setName] = useState("Abandoned cart recovery");
  const [trigger, setTrigger] = useState("cart_abandoned");
  const [firstDelay, setFirstDelay] = useState("1h");
  const [conditions, setConditions] = useState<string[]>(["cart_value_gt_50"]);
  const [audience, setAudience] = useState<"all" | "segment">("all");
  const [segment, setSegment] = useState("vip");
  const [skipAfterPurchase, setSkipAfterPurchase] = useState(true);
  const [skipHighOrderCount, setSkipHighOrderCount] = useState(false);
  const [attachDiscount, setAttachDiscount] = useState(true);
  const [discountCode, setDiscountCode] = useState("COMEBACK10");
  const [messages, setMessages] = useState<MessageStep[]>([
    {
      id: "m1",
      template: "abandoned_cart_reminder",
      delay: "1h",
      body: "Hi {{first_name}}! You left items in your cart. Complete your order here: {{cart_url}}",
    },
    {
      id: "m2",
      template: "abandoned_cart_discount",
      delay: "12h",
      body: "Still thinking it over? Here's 10% off your order with code {{discount_code}}. Valid for 24 hours.",
    },
    {
      id: "m3",
      template: "abandoned_cart_final",
      delay: "24h",
      body: "Last chance — your cart expires soon and so does your discount.",
    },
  ]);

  const updateMessage = (id: string, patch: Partial<MessageStep>) => {
    setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };
  const removeMessage = (id: string) =>
    setMessages((ms) => ms.filter((m) => m.id !== id));
  const addMessage = () =>
    setMessages((ms) => [
      ...ms,
      {
        id: `m${ms.length + 1}`,
        template: TEMPLATES[0].value,
        delay: "24h",
        body: "",
      },
    ]);

  const previewMessages = useMemo(
    () => [
      {
        from: "business" as const,
        text: renderPreview(messages[0]?.body, discountCode),
        time: "1h",
        template: true,
      },
      messages[1]
        ? {
            from: "business" as const,
            text: renderPreview(messages[1].body, discountCode),
            time: "12h",
            template: true,
          }
        : null,
      messages[2]
        ? {
            from: "business" as const,
            text: renderPreview(messages[2].body, discountCode),
            time: "24h",
            template: true,
          }
        : null,
    ].filter(Boolean) as { from: "business"; text: string; time: string; template: true }[],
    [messages, discountCode],
  );

  return (
    <Page
      title={`Edit: ${name}`}
      subtitle="Trigger, message sequence and audience — all in one place."
      backAction={{ content: "Automations", url: "/app/automations" }}
      primaryAction={{
        content: "Activate",
        onAction: () => toast.success(`${name} is now live.`),
      }}
      secondaryActions={[
        { content: "Save draft", onAction: () => toast.success("Draft saved.") },
        {
          content: "Test send",
          onAction: () => toast.success("Test sent to your own WhatsApp number."),
        },
        {
          content: "Duplicate",
          onAction: () => toast.success(`Duplicated as \"${name} (copy)\".`),
        },
      ]}
    >
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <SectionHeading
                title="Automation name"
                subtitle="Only you see this — customers don't."
              />
              <TextField
                label="Name"
                labelHidden
                autoComplete="off"
                value={name}
                onChange={setName}
              />
            </BlockStack>
          </Card>

          <Box paddingBlockStart="500">
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Trigger"
                  subtitle="When Herald starts this automation for a customer."
                />
                <InlineStack gap="400" wrap>
                  <div style={{ minWidth: 260, flex: 1 }}>
                    <Select label="When" options={TRIGGERS} value={trigger} onChange={setTrigger} />
                  </div>
                  <div style={{ minWidth: 260, flex: 1 }}>
                    <Select
                      label="Wait before first message"
                      options={DELAYS}
                      value={firstDelay}
                      onChange={setFirstDelay}
                    />
                  </div>
                </InlineStack>
                <BlockStack gap="150">
                  <Text as="span" variant="bodyMd" fontWeight="semibold">
                    Conditions
                  </Text>
                  <InlineStack gap="150" wrap>
                    {conditions.map((c) => (
                      <Tag key={c} onRemove={() => setConditions((cs) => cs.filter((x) => x !== c))}>
                        {conditionLabel(c)}
                      </Tag>
                    ))}
                    <Button
                      variant="plain"
                      onClick={() => {
                        setConditions((cs) =>
                          cs.includes("cart_value_gt_50") ? cs : [...cs, "cart_value_gt_50"],
                        );
                        toast.success("Condition added.");
                      }}
                    >
                      + Add condition
                    </Button>
                  </InlineStack>
                </BlockStack>
              </BlockStack>
            </Card>
          </Box>

          <Box paddingBlockStart="500">
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Message sequence"
                  subtitle="Each step fires only if the customer hasn't purchased yet."
                  action={
                    <Button onClick={addMessage} variant="plain">
                      + Add message
                    </Button>
                  }
                />
                <BlockStack gap="400">
                  {messages.map((m, i) => (
                    <MessageEditor
                      key={m.id}
                      index={i + 1}
                      total={messages.length}
                      message={m}
                      onChange={(patch) => updateMessage(m.id, patch)}
                      onRemove={() => removeMessage(m.id)}
                      onTest={() =>
                        toast.success(`Test send for message ${i + 1} queued.`)
                      }
                    />
                  ))}
                </BlockStack>
              </BlockStack>
            </Card>
          </Box>
        </Layout.Section>

        <Layout.Section variant="oneThird">
          <BlockStack gap="500">
            <Card>
              <BlockStack gap="400">
                <SectionHeading title="Recipients" />
                <ChoiceList
                  title="Send to"
                  titleHidden
                  choices={[
                    { label: "All opted-in customers", value: "all" },
                    { label: "Customer segment", value: "segment" },
                  ]}
                  selected={[audience]}
                  onChange={(v) => setAudience((v[0] as "all" | "segment") ?? "all")}
                />
                {audience === "segment" ? (
                  <Select label="Segment" options={SEGMENTS} value={segment} onChange={setSegment} />
                ) : null}
                <ChoiceList
                  allowMultiple
                  title="Skip customers who"
                  choices={[
                    { label: "Purchased after message 1", value: "purchased" },
                    { label: "Have 10+ orders", value: "high_order_count" },
                  ]}
                  selected={[
                    skipAfterPurchase ? "purchased" : "",
                    skipHighOrderCount ? "high_order_count" : "",
                  ].filter(Boolean)}
                  onChange={(v) => {
                    setSkipAfterPurchase(v.includes("purchased"));
                    setSkipHighOrderCount(v.includes("high_order_count"));
                  }}
                />
                <InlineStack align="space-between" blockAlign="center">
                  <Text as="span" variant="bodyMd">
                    Frequency cap
                  </Text>
                  <Badge>Max 2 / customer / week</Badge>
                </InlineStack>
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Discount"
                  action={
                    <Button
                      pressed={attachDiscount}
                      onClick={() => setAttachDiscount((v) => !v)}
                      size="slim"
                    >
                      {attachDiscount ? "On" : "Off"}
                    </Button>
                  }
                />
                {attachDiscount ? (
                  <TextField
                    label="Code"
                    autoComplete="off"
                    value={discountCode}
                    onChange={setDiscountCode}
                    helpText="Attached to message 2. Must exist in Shopify → Discounts."
                  />
                ) : (
                  <Text as="span" tone="subdued" variant="bodySm">
                    No discount attached — sequence relies on urgency copy alone.
                  </Text>
                )}
              </BlockStack>
            </Card>

            <Card>
              <BlockStack gap="300">
                <SectionHeading
                  title="Preview on WhatsApp"
                  subtitle="Uses sample data — real customer variables get substituted at send."
                />
                <WhatsAppPreview messages={previewMessages} />
              </BlockStack>
            </Card>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}

function MessageEditor({
  index,
  total,
  message,
  onChange,
  onRemove,
  onTest,
}: {
  index: number;
  total: number;
  message: MessageStep;
  onChange: (patch: Partial<MessageStep>) => void;
  onRemove: () => void;
  onTest: () => void;
}) {
  return (
    <Box
      background="bg-surface"
      borderColor="border"
      borderWidth="025"
      borderRadius="300"
      padding="400"
    >
      <BlockStack gap="300">
        <InlineStack align="space-between" blockAlign="center">
          <InlineStack gap="200" blockAlign="center">
            <Badge>{`Step ${index} of ${total}`}</Badge>
            <Badge tone="info">{`Delay: ${delayLabel(message.delay)}`}</Badge>
          </InlineStack>
          <InlineStack gap="150">
            <Button variant="plain" onClick={onTest}>
              Test send
            </Button>
            <Button variant="plain" tone="critical" onClick={onRemove} disabled={total === 1}>
              Remove
            </Button>
          </InlineStack>
        </InlineStack>
        <InlineStack gap="400" wrap>
          <div style={{ minWidth: 260, flex: 1 }}>
            <Select
              label="Template"
              options={TEMPLATES}
              value={message.template}
              onChange={(v) => onChange({ template: v })}
            />
          </div>
          <div style={{ minWidth: 220, flex: 1 }}>
            <Select
              label="Delay from previous step"
              options={DELAYS}
              value={message.delay}
              onChange={(v) => onChange({ delay: v })}
            />
          </div>
        </InlineStack>
        <TextField
          label="Body"
          autoComplete="off"
          multiline={3}
          value={message.body}
          onChange={(v) => onChange({ body: v })}
          helpText="Use {{first_name}}, {{cart_url}}, {{discount_code}} — filled in at send."
        />
      </BlockStack>
    </Box>
  );
}

function delayLabel(v: string) {
  return DELAYS.find((d) => d.value === v)?.label ?? v;
}

function conditionLabel(c: string) {
  switch (c) {
    case "cart_value_gt_50":
      return "Cart value > $50";
    case "first_time":
      return "First-time visitor";
    default:
      return c;
  }
}

function renderPreview(body: string | undefined, discountCode: string) {
  if (!body) return "";
  return body
    .replace(/{{first_name}}/g, "Ali")
    .replace(/{{cart_url}}/g, "shop.link/c/8f3k")
    .replace(/{{discount_code}}/g, discountCode || "COMEBACK10");
}
