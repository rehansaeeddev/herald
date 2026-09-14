import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  Checkbox,
  InlineGrid,
  InlineStack,
  Page,
  ResourceItem,
  ResourceList,
  Select,
  Text,
  TextField,
} from "@shopify/polaris";
import { useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { TemplateStatus } from "../components/StatusBadge";
import { WhatsAppPhonePreview } from "../components/WhatsAppPhonePreview";
import { useAppToast } from "../hooks/useAppToast";

type Template = {
  id: string;
  name: string;
  category: "utility" | "marketing" | "authentication";
  language: string;
  status: "approved" | "pending" | "rejected" | "paused";
  body: string;
  variables: string[];
  footer?: string;
  buttons?: string[];
  lastUsed?: string;
  sends?: number;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    templates: [
      {
        id: "order_confirmation_v2",
        name: "order_confirmation_v2",
        category: "utility",
        language: "en",
        status: "approved",
        body:
          "Hi {{1}}! Thanks for your order at Oveelab. Order {{2}} for PKR {{3}} is confirmed. We'll message you again when it ships.",
        variables: ["Ali", "#1042", "3,890"],
        footer: "Oveelab · Reply STOP to unsubscribe",
        buttons: ["Track order"],
        lastUsed: "2 minutes ago",
        sends: 2456,
      },
      {
        id: "shipping_update",
        name: "shipping_update",
        category: "utility",
        language: "en",
        status: "approved",
        body:
          "Your Oveelab order {{1}} shipped. Track it here: {{2}}. Estimated delivery: {{3}}.",
        variables: ["#1042", "trk.link/9x3", "Sep 12"],
        buttons: ["Track"],
        sends: 1234,
      },
      {
        id: "abandoned_cart_reminder",
        name: "abandoned_cart_reminder",
        category: "marketing",
        language: "en",
        status: "approved",
        body:
          "Hi {{1}}! You left items in your cart. Complete your order here: {{2}}",
        variables: ["Ali", "shop.link/c/8f3k"],
        buttons: ["Complete order"],
        sends: 402,
      },
      {
        id: "abandoned_cart_discount",
        name: "abandoned_cart_discount",
        category: "marketing",
        language: "en",
        status: "approved",
        body:
          "Still thinking it over, {{1}}? Here's 10% off with code {{2}}. Valid for 24 hours.",
        variables: ["Ali", "COMEBACK10"],
        buttons: ["Complete order"],
        sends: 168,
      },
      {
        id: "order_confirmation_ur",
        name: "order_confirmation_ur",
        category: "utility",
        language: "ur",
        status: "pending",
        body:
          "ہیلو {{1}}! Oveelab پر آپ کے آرڈر کا شکریہ۔ آرڈر {{2}} PKR {{3}} کے لیے تصدیق شدہ ہے۔",
        variables: ["Ali", "#1042", "3,890"],
      },
      {
        id: "otp_login",
        name: "otp_login",
        category: "authentication",
        language: "en",
        status: "approved",
        body: "Your Oveelab code is {{1}}. It expires in 10 minutes.",
        variables: ["482913"],
      },
      {
        id: "order_receipt_detailed",
        name: "order_receipt_detailed",
        category: "utility",
        language: "en",
        status: "approved",
        body:
          "Hi {{1}}, thank you for shopping with Oveelab! 🎉\n\nHere's your full order summary:\n\n🧾 Order: {{2}}\n📅 Placed: {{3}}\n\nItems:\n• Classic Tee (Blue, M) × 1 — PKR 1,290\n• Canvas Tote Bag × 2 — PKR 1,600\n• Enamel Mug × 1 — PKR 1,000\n\nSubtotal: PKR 3,890\nShipping: PKR 250\nCOD fee: PKR 50\nTotal: PKR {{4}}\n\n🚚 Delivery: {{5}} (2–4 working days)\n📍 Address: {{6}}\n\nYou can track your order anytime with the button below. If anything looks wrong, just reply to this message and our team will help you out. Thanks again for supporting a small business! 💚",
        variables: [
          "Ali",
          "#1042",
          "Sep 14, 2026",
          "4,190",
          "Standard COD",
          "House 12, Street 5, Gulberg, Lahore",
        ],
        footer: "Oveelab · Reply STOP to unsubscribe",
        buttons: ["Track order", "Contact support"],
        sends: 87,
      },
      {
        id: "big_sale_announcement",
        name: "big_sale_announcement",
        category: "marketing",
        language: "en",
        status: "pending",
        body:
          "🔥 {{1}}, our biggest sale of the year is LIVE! 🔥\n\nFor the next 48 hours only, everything at Oveelab is up to 50% OFF — no minimum spend, no catch.\n\n✨ What's waiting for you:\n• New winter collection — just dropped\n• Best-selling tees restocked in all sizes\n• Free delivery on orders over PKR 3,000\n• An extra 10% off with code {{2}} at checkout\n\nWe've had customers empty their carts in minutes last time, and stock is limited on the popular items. Don't wait until your size sells out!\n\nTap below to start shopping now — and thank you for being part of the Oveelab family. 💚",
        variables: ["Ali", "SAVE10"],
        footer: "Oveelab · Reply STOP to opt out",
        buttons: ["Shop the sale"],
        sends: 0,
      },
    ] as Template[],
  };
};

export default function TemplatesRoute() {
  const { templates } = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [category, setCategory] = useState<string[]>(["utility", "marketing", "authentication"]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string>(templates[0]?.id ?? "");
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("marketing");
  const [newLanguage, setNewLanguage] = useState("en");
  const [newBody, setNewBody] = useState("");

  const filtered = useMemo(
    () =>
      templates.filter(
        (t) =>
          category.includes(t.category) &&
          (statusFilter === "all" || t.status === statusFilter),
      ),
    [templates, category, statusFilter],
  );

  const active = filtered.find((t) => t.id === selectedId) ?? filtered[0];

  const toggleCategory = (c: string) =>
    setCategory((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));

  const submitNew = () => {
    if (!newName.trim() || !newBody.trim()) {
      toast.error("Name and body are required.");
      return;
    }
    toast.success(`"${newName}" submitted to Meta. Approval usually within 24h.`);
    setShowNew(false);
    setNewName("");
    setNewBody("");
  };

  return (
    <Page
      title="Templates"
      subtitle="Pre-approved message shapes. Meta reviews new templates before you can send them."
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: showNew ? "Cancel" : "Submit new template",
        onAction: () => setShowNew((v) => !v),
      }}
    >
      <BlockStack gap="500">
        <InlineGrid columns={{ xs: 1, md: 2 }} gap="500">
          {/* Row 1, left — Filters (categories on one line) */}
          <Card>
            <BlockStack gap="400">
              <SectionHeading title="Filters" />
              <BlockStack gap="150">
                <Text as="span" variant="bodyMd" fontWeight="semibold">
                  Category
                </Text>
                <InlineStack gap="400" wrap>
                  <Checkbox
                    label="Utility"
                    checked={category.includes("utility")}
                    onChange={() => toggleCategory("utility")}
                  />
                  <Checkbox
                    label="Marketing"
                    checked={category.includes("marketing")}
                    onChange={() => toggleCategory("marketing")}
                  />
                  <Checkbox
                    label="Authentication"
                    checked={category.includes("authentication")}
                    onChange={() => toggleCategory("authentication")}
                  />
                </InlineStack>
              </BlockStack>
              <Select
                label="Status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { label: "All", value: "all" },
                  { label: "Approved", value: "approved" },
                  { label: "Pending", value: "pending" },
                  { label: "Rejected", value: "rejected" },
                  { label: "Paused", value: "paused" },
                ]}
              />
            </BlockStack>
          </Card>

          {/* Row 1, right — selected template detail */}
          {active ? (
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title={active.name}
                  subtitle={`${active.category} · ${active.language.toUpperCase()}`}
                  action={<TemplateStatus status={active.status} />}
                />
                <InlineStack gap="200" wrap>
                  <Badge>{`${(active.sends ?? 0).toLocaleString()} sent`}</Badge>
                  {active.lastUsed ? (
                    <Badge>{`Last used ${active.lastUsed}`}</Badge>
                  ) : null}
                </InlineStack>
                <InlineStack gap="200" wrap>
                  <Button
                    onClick={() => toast.success(`Test send queued for ${active.name}.`)}
                  >
                    Test send
                  </Button>
                  <Button
                    onClick={() => {
                      navigator.clipboard
                        ?.writeText(active.name)
                        .then(() => toast.success("Template name copied."))
                        .catch(() => toast.error("Copy failed."));
                    }}
                  >
                    Copy name
                  </Button>
                  <Button
                    onClick={() => toast.success(`Duplicated as ${active.name}_v2.`)}
                  >
                    Duplicate
                  </Button>
                </InlineStack>
              </BlockStack>
            </Card>
          ) : (
            <Card>
              <Text as="p" tone="subdued" variant="bodyMd">
                Pick a template from the list to see its details.
              </Text>
            </Card>
          )}
        </InlineGrid>

        {/* Templates list (grows to fill) + phone preview (fixed width) */}
        <div style={{ display: "flex", gap: 20, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 360px", minWidth: 0 }}>
            {/* templates list (Polaris ResourceList; scrolls) */}
            <Card padding="0">
            <Box padding="300" borderBlockEndWidth="025" borderColor="border">
              <SectionHeading title={`Templates · ${filtered.length}`} />
            </Box>
            <div style={{ maxHeight: 320, overflowY: "auto" }}>
              {filtered.length === 0 ? (
                <Box padding="400">
                  <Text as="p" tone="subdued" variant="bodyMd">
                    No templates match this filter.
                  </Text>
                </Box>
              ) : (
                <ResourceList
                  resourceName={{ singular: "template", plural: "templates" }}
                  items={filtered}
                  renderItem={(t) => (
                    <ResourceItem
                      id={t.id}
                      onClick={() => setSelectedId(t.id)}
                      accessibilityLabel={`View ${t.name}`}
                    >
                      <InlineStack align="space-between" blockAlign="center" gap="300" wrap={false}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <BlockStack gap="050" inlineAlign="start">
                            <Text as="span" variant="bodyMd" fontWeight="semibold">
                              {t.name}
                            </Text>
                            <Text as="span" tone="subdued" variant="bodySm" truncate>
                              {t.body}
                            </Text>
                          </BlockStack>
                        </div>
                        <InlineStack gap="150" wrap={false} blockAlign="center">
                          <Badge>{t.category}</Badge>
                          <Badge>{t.language.toUpperCase()}</Badge>
                          <TemplateStatus status={t.status} />
                        </InlineStack>
                      </InlineStack>
                    </ResourceItem>
                  )}
                />
              )}
              </div>
            </Card>
          </div>

          {/* Phone preview — fixed width, stands on its own */}
          <div style={{ flex: "0 0 300px" }}>
            {active ? (
              <BlockStack gap="300">
                <SectionHeading
                  title="Preview"
                  subtitle="How the customer sees it in WhatsApp."
                />
                <WhatsAppPhonePreview
                  businessName="Oveelab"
                  body={renderBody(active)}
                  buttons={active.buttons}
                  footer={active.footer}
                  time="now"
                />
              </BlockStack>
            ) : (
              <Card>
                <Text as="p" tone="subdued" variant="bodyMd">
                  No preview — select a template.
                </Text>
              </Card>
            )}
          </div>
        </div>

        {showNew ? (
          <Card>
            <BlockStack gap="400">
              <SectionHeading
                title="Submit a new template"
                subtitle="Meta will review it within 24 hours."
              />
              <TextField
                label="Template name"
                autoComplete="off"
                value={newName}
                onChange={setNewName}
                placeholder="lowercase_snake_case"
                helpText="Must be unique across your WABA. No spaces, no capitals."
              />
              <InlineStack gap="400" wrap>
                <div style={{ minWidth: 240, flex: 1 }}>
                  <Select
                    label="Category"
                    value={newCategory}
                    onChange={setNewCategory}
                    options={[
                      { label: "Utility", value: "utility" },
                      { label: "Marketing", value: "marketing" },
                      { label: "Authentication", value: "authentication" },
                    ]}
                  />
                </div>
                <div style={{ minWidth: 240, flex: 1 }}>
                  <Select
                    label="Language"
                    value={newLanguage}
                    onChange={setNewLanguage}
                    options={[
                      { label: "English", value: "en" },
                      { label: "Urdu", value: "ur" },
                      { label: "Arabic", value: "ar" },
                      { label: "Spanish", value: "es" },
                    ]}
                  />
                </div>
              </InlineStack>
              <TextField
                label="Body"
                autoComplete="off"
                multiline={3}
                value={newBody}
                onChange={setNewBody}
                helpText="Use {{1}}, {{2}}… for variables. Meta rejects promotional-only marketing templates without utility."
                maxLength={1024}
                showCharacterCount
              />
              <InlineStack align="end" gap="200">
                <Button onClick={() => setShowNew(false)}>Cancel</Button>
                <Button variant="primary" onClick={submitNew}>
                  Submit for review
                </Button>
              </InlineStack>
            </BlockStack>
          </Card>
        ) : null}
      </BlockStack>
    </Page>
  );
}

function renderBody(t: Template): string {
  let out = t.body;
  t.variables.forEach((v, i) => {
    out = out.replace(new RegExp(`{{${i + 1}}}`, "g"), v);
  });
  return out;
}
