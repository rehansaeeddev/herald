import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { redirect, useFetcher, useLoaderData } from "react-router";
import {
  Badge,
  Banner,
  BlockStack,
  Button,
  Card,
  InlineGrid,
  InlineStack,
  Layout,
  List,
  Modal,
  Page,
  Select,
  Text,
  TextField,
} from "@shopify/polaris";
import { DeleteIcon } from "@shopify/polaris-icons";
import { TitleBar } from "@shopify/app-bridge-react";
import { useEffect, useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { useAppToast } from "../hooks/useAppToast";
import { WhatsAppPhonePreview } from "../components/WhatsAppPhonePreview";
import {
  BUTTON_TYPE_LABEL,
  INSERT_VARS,
  STATUS_META,
  STORE_NAME,
  extractVariables,
  getTemplate,
  renderTemplateBody,
  sampleValueFor,
  type ButtonType,
  type TemplateButton,
  type TemplateCategory,
} from "../lib/templates.data";
import {
  createMetaTemplate,
  deleteDraft,
  deleteMetaTemplate,
  editMetaTemplate,
  fetchMetaTemplates,
  getDraft,
  saveDraft,
  type TemplateInput,
} from "../lib/templates.server";
import {
  sendTemplateMessage,
  type TemplateButtonParam,
} from "../lib/whatsapp.server";

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const id = params.id ?? "";
  // Local draft first, then the live Meta template, then the sample catalog.
  const draft = await getDraft(session.shop, id);
  if (draft) return { template: draft, source: "draft" as const };
  const result = await fetchMetaTemplates(session.shop);
  if (result.ok) {
    const found = result.templates.find((t) => t.id === id);
    if (found) return { template: found, source: "meta" as const };
  }
  const sample = getTemplate(id);
  if (!sample) throw new Response("Template not found", { status: 404 });
  return { template: sample, source: "sample" as const };
};

type ActionResult = { ok: boolean; intent: string; error?: string | null };

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  if (intent === "delete") {
    // A draft lives only in our DB; a synced template is deleted on Meta.
    const draftId = String(form.get("draftId") ?? "");
    if (draftId) {
      await deleteDraft(shop, draftId);
      return redirect("/app/templates");
    }
    const name = String(form.get("name") ?? params.id ?? "");
    const res = await deleteMetaTemplate(shop, name);
    if (res.ok) return redirect("/app/templates");
    return { ok: false, intent, error: res.error } satisfies ActionResult;
  }

  if (intent === "save_draft") {
    let payload: Parameters<typeof saveDraft>[1];
    try {
      payload = JSON.parse(String(form.get("payload") ?? "{}"));
    } catch {
      return { ok: false, intent, error: "Invalid draft data." } satisfies ActionResult;
    }
    const res = await saveDraft(shop, payload);
    return { ok: res.ok, intent, error: res.ok ? null : res.error } satisfies ActionResult;
  }

  if (intent === "submit_review") {
    let payload: TemplateInput & { metaId?: string; draftId?: string };
    try {
      payload = JSON.parse(String(form.get("payload") ?? "{}"));
    } catch {
      return { ok: false, intent, error: "Invalid template data." } satisfies ActionResult;
    }
    // Existing (synced) template → edit + resubmit; brand-new / draft → create.
    const res = payload.metaId
      ? await editMetaTemplate(shop, payload.metaId, payload)
      : await createMetaTemplate(shop, payload);
    // A draft that submitted successfully is now on Meta — remove the local copy.
    if (res.ok && payload.draftId) {
      await deleteDraft(shop, payload.draftId);
      return redirect("/app/templates");
    }
    return { ok: res.ok, intent, error: res.ok ? null : res.error } satisfies ActionResult;
  }

  if (intent === "test_send") {
    const to = String(form.get("to") ?? "").trim();
    if (!to) return { ok: false, intent, error: "Enter a recipient number." } satisfies ActionResult;
    const template = String(form.get("template") ?? "");
    const language = String(form.get("language") ?? "en_US");
    let variables: string[] = [];
    try {
      const parsed = JSON.parse(String(form.get("variables") ?? "[]"));
      if (Array.isArray(parsed)) variables = parsed.map((v) => String(v));
    } catch {
      // send without variables
    }
    let buttons: TemplateButtonParam[] = [];
    try {
      const parsed = JSON.parse(String(form.get("buttons") ?? "[]"));
      if (Array.isArray(parsed)) buttons = parsed;
    } catch {
      // send without button params
    }
    const res = await sendTemplateMessage(shop, { to, template, language, variables, buttons });
    return { ok: res.ok, intent, error: res.ok ? null : res.error } satisfies ActionResult;
  }

  return { ok: false, intent, error: "Unknown action." } satisfies ActionResult;
};

/** Status → banner tone + copy shown at the top of the editor. */
const STATUS_BANNER: Record<
  string,
  { tone: "success" | "warning" | "critical" | "info"; body: string }
> = {
  approved: {
    tone: "success",
    body: "This template is approved. Automations and campaigns can send it.",
  },
  in_review: {
    tone: "warning",
    body: "Meta is reviewing this template. We'll email you as soon as it's approved, usually within minutes.",
  },
  rejected: {
    tone: "critical",
    body: "Meta rejected this template. Fix the issue below and submit it again.",
  },
  draft: {
    tone: "info",
    body: "This template is a draft. Submit it for review when you're ready to send it.",
  },
};

const HEADER_OPTIONS = ["No header", "Text", "Image", "Video", "Document"];

/** What the value field means (and its placeholder) per button type. */
const BUTTON_VALUE_FIELD: Record<ButtonType, { label: string; placeholder: string } | null> = {
  visit_website: { label: "Link", placeholder: "Store link" },
  call: { label: "Phone number", placeholder: "+1 555 000 0000" },
  copy_code: { label: "Offer code", placeholder: "SAVE10" },
  quick_reply: null,
};

export default function TemplateDetailRoute() {
  const { template, source } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const fetcher = useFetcher<ActionResult>();
  const busy = fetcher.state !== "idle";
  const isDraft = source === "draft";
  const draftId = isDraft ? template.id : undefined;

  const status = STATUS_META[template.status];
  const banner = STATUS_BANNER[template.status];

  const [showDelete, setShowDelete] = useState(false);
  const [showTest, setShowTest] = useState(false);
  const [testTo, setTestTo] = useState("");

  // Editable form state, seeded from the fixture.
  const [name, setName] = useState(template.name);
  const [category, setCategory] = useState<string>(template.category);
  const [language, setLanguage] = useState(template.language);
  const [header, setHeader] = useState(template.header ?? "No header");
  const [body, setBody] = useState(template.body);
  const [footer, setFooter] = useState(template.footer ?? "");
  const [values, setValues] = useState<Record<string, string>>(
    () => ({ ...template.sampleValues }),
  );
  const [buttons, setButtons] = useState<TemplateButton[]>(
    () =>
      template.buttonSpecs ??
      (template.buttons ?? []).map((text) => ({ type: "visit_website" as ButtonType, text })),
  );

  const variables = useMemo(() => extractVariables(body), [body]);

  // Merge typed example values with defaults for the preview substitution.
  const effectiveValues = useMemo(() => {
    const out: Record<string, string> = {};
    for (const key of variables) out[key] = values[key] ?? sampleValueFor(key);
    return out;
  }, [variables, values]);

  const insertVariable = (key: string) => setBody((b) => `${b}{{${key}}}`);
  const setValue = (key: string, v: string) =>
    setValues((cur) => ({ ...cur, [key]: v }));
  const updateButton = (index: number, patch: Partial<TemplateButton>) =>
    setButtons((cur) => cur.map((b, i) => (i === index ? { ...b, ...patch } : b)));
  const removeButton = (index: number) =>
    setButtons((cur) => cur.filter((_, i) => i !== index));
  const addButton = (type: ButtonType) =>
    setButtons((cur) => [...cur, { type, text: "" }]);

  const previewActions = buttons
    .filter((b) => b.text.trim().length > 0)
    .map((b) => ({ label: b.text, kind: b.type }));

  // Positional body values in variable order — what Meta's send/create expect.
  const orderedValues = () => variables.map((k) => effectiveValues[k] ?? "");

  const submitReview = () =>
    fetcher.submit(
      {
        intent: "submit_review",
        payload: JSON.stringify({
          metaId: template.metaId,
          draftId,
          name: name.trim(),
          category: category as TemplateCategory,
          language,
          body,
          footer: footer || undefined,
          buttons,
          values: effectiveValues,
        }),
      },
      { method: "post" },
    );

  const confirmDelete = () =>
    fetcher.submit(
      { intent: "delete", name: template.name, draftId: draftId ?? "" },
      { method: "post" },
    );

  const saveDraftAction = () =>
    fetcher.submit(
      {
        intent: "save_draft",
        payload: JSON.stringify({
          id: draftId,
          name: name.trim(),
          category: category as TemplateCategory,
          language,
          body,
          footer: footer || undefined,
          buttons,
          values: effectiveValues,
        }),
      },
      { method: "post" },
    );

  // Coupon params for copy-code buttons (index matches the template's button order).
  const buttonParams = (): TemplateButtonParam[] =>
    (template.buttonSpecs ?? []).flatMap((b, i) =>
      b.type === "copy_code"
        ? [
            {
              subType: "copy_code",
              index: String(i),
              parameters: [{ type: "coupon_code", coupon_code: b.value || "SAVE15" }],
            },
          ]
        : [],
    );

  const sendTest = () =>
    fetcher.submit(
      {
        intent: "test_send",
        to: testTo,
        template: template.name,
        language,
        variables: JSON.stringify(orderedValues()),
        buttons: JSON.stringify(buttonParams()),
      },
      { method: "post" },
    );

  // Surface action results as toasts (delete success redirects, so no toast).
  useEffect(() => {
    const data = fetcher.data;
    if (!data || fetcher.state !== "idle") return;
    if (data.intent === "submit_review") {
      data.ok
        ? toast.success(`"${name}" submitted to Meta for review.`)
        : toast.error(data.error ?? "Couldn't submit the template.");
    } else if (data.intent === "test_send") {
      if (data.ok) {
        toast.success(`Test sent to ${testTo}.`);
        setShowTest(false);
      } else {
        toast.error(data.error ?? "Test send failed.");
      }
    } else if (data.intent === "save_draft") {
      data.ok
        ? toast.success("Draft saved.")
        : toast.error(data.error ?? "Couldn't save the draft.");
    } else if (data.intent === "delete" && !data.ok) {
      toast.error(data.error ?? "Couldn't delete the template.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.data, fetcher.state]);

  return (
    <Page fullWidth>
      <TitleBar title={template.name}>
        <button variant="primary" onClick={submitReview}>
          Submit for review
        </button>
        <button onClick={saveDraftAction}>Save draft</button>
        <button tone="critical" onClick={() => setShowDelete(true)}>
          Delete
        </button>
      </TitleBar>

      <Layout>
        {/* Left column — the editor */}
        <Layout.Section>
          <BlockStack gap="400">
            <Banner tone={banner.tone} title={status.label}>
              <p>{banner.body}</p>
            </Banner>

            {template.status === "rejected" && template.rejectedReason ? (
              <Banner tone="critical" title="Why Meta rejected this">
                <p>{template.rejectedReason}</p>
              </Banner>
            ) : null}

            {/* Name + category + language */}
            <Card>
              <BlockStack gap="400">
                <BlockStack gap="150">
                  <TextField
                    label="Template name"
                    autoComplete="off"
                    value={name}
                    onChange={setName}
                    maxLength={100}
                    showCharacterCount
                  />
                  <InlineStack align="space-between" blockAlign="center" gap="200" wrap={false}>
                    <Text as="span" variant="bodySm" tone="subdued">
                      Lowercase letters, numbers and underscores. Customers never see it.
                    </Text>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </InlineStack>
                </BlockStack>

                <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
                  <Select
                    label="Category"
                    value={category}
                    onChange={setCategory}
                    options={["Marketing", "Utility", "Authentication"]}
                    helpText="Offers, launches and reminders. Customers can opt out."
                  />
                  <Select
                    label="Language"
                    value={language}
                    onChange={setLanguage}
                    options={["English", "Urdu", "Arabic", "Spanish"]}
                  />
                </InlineGrid>
              </BlockStack>
            </Card>

            {/* Header */}
            <Card>
              <BlockStack gap="200">
                <Text as="h2" variant="headingSm">Header</Text>
                <Select
                  label="Header"
                  labelHidden
                  value={header}
                  onChange={setHeader}
                  options={HEADER_OPTIONS}
                />
              </BlockStack>
            </Card>

            {/* Message body */}
            <Card>
              <BlockStack gap="300">
                <Text as="h2" variant="headingSm">Message</Text>
                <TextField
                  label="Body"
                  autoComplete="off"
                  value={body}
                  onChange={setBody}
                  multiline={5}
                  maxLength={1024}
                  showCharacterCount
                  helpText="*bold*  _italic_  ~strikethrough~"
                />

                <BlockStack gap="150">
                  <Text as="span" variant="bodySm" tone="subdued">Insert:</Text>
                  <InlineStack gap="200" wrap>
                    {INSERT_VARS.map((v) => (
                      <Button key={v.key} size="slim" onClick={() => insertVariable(v.key)}>
                        {v.label}
                      </Button>
                    ))}
                  </InlineStack>
                </BlockStack>

                <TextField
                  label="Footer (optional)"
                  autoComplete="off"
                  value={footer}
                  onChange={setFooter}
                  maxLength={60}
                  showCharacterCount
                  placeholder="Reply STOP to unsubscribe"
                />
              </BlockStack>
            </Card>

            {/* Example values */}
            {variables.length ? (
              <Card>
                <BlockStack gap="300">
                  <BlockStack gap="100">
                    <Text as="h2" variant="headingSm">Example values</Text>
                    <Text as="p" variant="bodySm" tone="subdued">
                      Meta reviews the template with these examples. Customers see their own details instead.
                    </Text>
                  </BlockStack>
                  <BlockStack gap="300">
                    {variables.map((key) => (
                      <InlineStack key={key} gap="300" blockAlign="center" wrap={false}>
                        <div style={{ width: 140, flex: "0 0 auto" }}>
                          <Text as="span" variant="bodyMd" tone="success">
                            <code>{`{{${key}}}`}</code>
                          </Text>
                        </div>
                        <div style={{ flex: 1 }}>
                          <TextField
                            label={`Example for ${key}`}
                            labelHidden
                            autoComplete="off"
                            value={values[key] ?? sampleValueFor(key)}
                            onChange={(v) => setValue(key, v)}
                          />
                        </div>
                      </InlineStack>
                    ))}
                  </BlockStack>
                </BlockStack>
              </Card>
            ) : null}

            {/* Buttons */}
            <Card>
              <BlockStack gap="400">
                <Text as="h2" variant="headingSm">Buttons</Text>

                {buttons.length ? (
                  <BlockStack gap="400">
                    {buttons.map((b, i) => {
                      const valueField = BUTTON_VALUE_FIELD[b.type];
                      return (
                        <InlineStack key={i} gap="300" blockAlign="end" wrap>
                          <div style={{ width: 150, flex: "0 0 auto" }}>
                            <TextField
                              label="Type"
                              autoComplete="off"
                              value={BUTTON_TYPE_LABEL[b.type]}
                              onChange={() => {}}
                              disabled
                            />
                          </div>
                          <div style={{ minWidth: 200, flex: 1 }}>
                            <TextField
                              label="Button text"
                              autoComplete="off"
                              value={b.text}
                              onChange={(v) => updateButton(i, { text: v })}
                              maxLength={25}
                              showCharacterCount
                            />
                          </div>
                          {valueField ? (
                            <div style={{ minWidth: 200, flex: 1 }}>
                              <TextField
                                label={valueField.label}
                                autoComplete="off"
                                value={b.value ?? ""}
                                onChange={(v) => updateButton(i, { value: v })}
                                placeholder={valueField.placeholder}
                              />
                            </div>
                          ) : null}
                          <Button
                            icon={DeleteIcon}
                            accessibilityLabel={`Remove ${BUTTON_TYPE_LABEL[b.type]} button`}
                            tone="critical"
                            variant="tertiary"
                            onClick={() => removeButton(i)}
                          />
                        </InlineStack>
                      );
                    })}
                  </BlockStack>
                ) : (
                  <Text as="p" variant="bodySm" tone="subdued">
                    No buttons yet. Add up to three.
                  </Text>
                )}

                <InlineStack gap="200" wrap>
                  <Button icon={PlusInline} onClick={() => addButton("visit_website")}>
                    Visit website
                  </Button>
                  <Button icon={PlusInline} onClick={() => addButton("quick_reply")}>
                    Quick reply
                  </Button>
                  <Button icon={PlusInline} onClick={() => addButton("copy_code")}>
                    Copy code
                  </Button>
                  <Button icon={PlusInline} onClick={() => addButton("call")}>
                    Call phone number
                  </Button>
                </InlineStack>
              </BlockStack>
            </Card>
          </BlockStack>
        </Layout.Section>

        {/* Right column — preview + tips */}
        <Layout.Section variant="oneThird">
          <BlockStack gap="400">
            <BlockStack gap="200">
              <Text as="h2" variant="headingSm">Preview</Text>
              <WhatsAppPhonePreview
                businessName={STORE_NAME}
                subtitle="Business account"
                verified
                securityNotice
                body={renderTemplateBody(body, effectiveValues)}
                actions={previewActions}
                footer={footer || undefined}
                time="9:41"
              />
              <Button
                fullWidth
                onClick={() => setShowTest(true)}
                disabled={template.status !== "approved"}
              >
                Send test
              </Button>
              {template.status !== "approved" ? (
                <Text as="p" variant="bodySm" tone="subdued" alignment="center">
                  Only approved templates can be sent.
                </Text>
              ) : null}
            </BlockStack>

            <Card>
              <BlockStack gap="200">
                <Text as="h2" variant="headingSm">Tips for a fast approval</Text>
                <List>
                  <List.Item>Say who you are and why you're messaging.</List.Item>
                  <List.Item>Don't start or end with a variable.</List.Item>
                  <List.Item>Keep order updates free of promotions, or Meta moves them to Marketing.</List.Item>
                  <List.Item>Give realistic example values.</List.Item>
                </List>
              </BlockStack>
            </Card>
          </BlockStack>
        </Layout.Section>
      </Layout>

      <Modal
        open={showDelete}
        onClose={() => setShowDelete(false)}
        title={`Delete "${template.name}"?`}
        primaryAction={{
          content: "Delete",
          destructive: true,
          loading: busy,
          onAction: confirmDelete,
        }}
        secondaryActions={[{ content: "Cancel", onAction: () => setShowDelete(false) }]}
      >
        <Modal.Section>
          <Text as="p" variant="bodyMd">
            This removes the template from your WhatsApp account for every language.
            Automations using it will stop sending until you pick another template.
            This can't be undone.
          </Text>
        </Modal.Section>
      </Modal>

      <Modal
        open={showTest}
        onClose={() => setShowTest(false)}
        title="Send a test"
        primaryAction={{
          content: "Send test",
          loading: busy,
          disabled: !testTo.trim(),
          onAction: sendTest,
        }}
        secondaryActions={[{ content: "Cancel", onAction: () => setShowTest(false) }]}
      >
        <Modal.Section>
          <BlockStack gap="300">
            <Text as="p" variant="bodySm" tone="subdued">
              Sends this approved template using your example values. The recipient
              must be a verified test recipient on your WhatsApp number.
            </Text>
            <TextField
              label="Recipient WhatsApp number"
              autoComplete="off"
              value={testTo}
              onChange={setTestTo}
              placeholder="+92 300 0000000"
              inputMode="tel"
            />
            {source === "sample" ? (
              <Banner tone="warning">
                <p>
                  This is a sample template. Connect WhatsApp and open one of your real
                  templates to actually send.
                </p>
              </Banner>
            ) : null}
          </BlockStack>
        </Modal.Section>
      </Modal>
    </Page>
  );
}

/** Small inline "+" used on the add-button controls. */
function PlusInline() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
      <path d="M10 4a.75.75 0 0 1 .75.75v4.5h4.5a.75.75 0 0 1 0 1.5h-4.5v4.5a.75.75 0 0 1-1.5 0v-4.5h-4.5a.75.75 0 0 1 0-1.5h4.5v-4.5A.75.75 0 0 1 10 4Z" />
    </svg>
  );
}
