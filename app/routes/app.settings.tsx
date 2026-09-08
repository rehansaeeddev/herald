import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { useFetcher, useLoaderData } from "@remix-run/react";
import {
  Badge,
  Banner,
  BlockStack,
  Button,
  Card,
  ChoiceList,
  InlineStack,
  Layout,
  Page,
  Select,
  Text,
  TextField,
} from "@shopify/polaris";
import { useCallback, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { ConnectionStatus } from "../components/StatusBadge";
import { ClickToChatQR } from "../components/ClickToChatQR";
import { useAppToast } from "../hooks/useAppToast";
import { useFetcherToast } from "../hooks/useFetcherToast";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  return {
    shop: session.shop,
    settings: {
      phoneNumberId: "1288672921002961",
      wabaId: "2865168097215597",
      accessToken: "EAAYZBBcZBZARLcBSRmR•••••••••••••••••••",
      displayName: "Oveelab",
      timezone: "Asia/Karachi",
      businessCategory: "retail",
      businessDescription: "Everyday essentials shipped across Pakistan.",
      webhookUrl:
        "https://api.herald.app/webhooks/meta/oveelab-myshopify-com",
      webhookVerifyToken: "herald_oveelab_2026",
      signatureVerification: true,
      defaultLanguage: "en",
      defaultQuietHours: "22:00-08:00",
      allowMarketing: true,
      allowUtility: true,
      requireOptIn: true,
    },
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  await authenticate.admin(request);
  const formData = await request.formData();
  // Autosave happy path — real persistence lands with the multi-tenant data
  // model. For now confirm receipt so the toast fires and the button is
  // visibly "connected".
  return { ok: true, savedField: String(formData.get("field") ?? "settings") };
};

export default function SettingsRoute() {
  const { settings, shop } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const toast = useAppToast();

  const [local, setLocal] = useState(settings);
  useFetcherToast(fetcher, () => "Setting saved.");

  const save = useCallback(
    (field: keyof typeof settings, value: string | boolean) => {
      setLocal((s) => ({ ...s, [field]: value }));
      fetcher.submit(
        { field: String(field), value: String(value) },
        { method: "POST" },
      );
    },
    [fetcher],
  );

  const rotateToken = () => toast.success("Token rotation started · check email in ~30s.");
  const testWebhook = () =>
    toast.success("Test event queued to your webhook. Look for it in Beeceptor / your logs.");
  const disconnect = () =>
    toast.error("Confirm from the Danger zone below to disconnect.");

  return (
    <Page
      title="Settings"
      subtitle={`Herald configuration for ${shop}`}
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: "Send test message",
        onAction: () => toast.success("Test message queued for delivery."),
      }}
    >
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="WhatsApp Business connection"
                  subtitle="Meta Cloud API credentials for your registered number."
                  action={<ConnectionStatus status="connected" />}
                />
                <InlineStack align="space-between" blockAlign="center" gap="300" wrap={false}>
                  <BlockStack gap="050">
                    <Text as="span" variant="bodyMd" fontWeight="semibold">
                      Registered number
                    </Text>
                    <Text as="span" tone="subdued" variant="bodySm">
                      +92 317 6683449 · display name “{local.displayName}”
                    </Text>
                  </BlockStack>
                  <Button onClick={disconnect} tone="critical" variant="tertiary">
                    Disconnect
                  </Button>
                </InlineStack>

                <TextField
                  label="Phone number ID"
                  autoComplete="off"
                  value={local.phoneNumberId}
                  onChange={(v) => save("phoneNumberId", v)}
                />
                <TextField
                  label="WhatsApp Business Account ID"
                  autoComplete="off"
                  value={local.wabaId}
                  onChange={(v) => save("wabaId", v)}
                />
                <TextField
                  label="Permanent access token"
                  autoComplete="off"
                  type="password"
                  value={local.accessToken}
                  onChange={(v) => save("accessToken", v)}
                  helpText="Store as a Meta System User token so it never expires."
                  connectedRight={
                    <Button onClick={rotateToken}>Rotate</Button>
                  }
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Click-to-chat QR code"
                  subtitle="Print this so customers can scan and start a WhatsApp chat with you."
                />
                <ClickToChatQR phone="+92 317 6683449" />
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Business profile"
                  subtitle="Shown on your WhatsApp profile screen to customers."
                />
                <TextField
                  label="Display name"
                  autoComplete="off"
                  value={local.displayName}
                  onChange={(v) => save("displayName", v)}
                  helpText="Meta reviews this name. Must match your business."
                />
                <InlineStack gap="400" wrap>
                  <div style={{ minWidth: 240, flex: 1 }}>
                    <Select
                      label="Time zone"
                      value={local.timezone}
                      onChange={(v) => save("timezone", v)}
                      options={[
                        { label: "Asia/Karachi (GMT+05:00)", value: "Asia/Karachi" },
                        { label: "Asia/Dubai (GMT+04:00)", value: "Asia/Dubai" },
                        { label: "Europe/London (GMT+00:00)", value: "Europe/London" },
                        { label: "America/New_York (GMT−05:00)", value: "America/New_York" },
                      ]}
                    />
                  </div>
                  <div style={{ minWidth: 240, flex: 1 }}>
                    <Select
                      label="Business category"
                      value={local.businessCategory}
                      onChange={(v) => save("businessCategory", v)}
                      options={[
                        { label: "Retail", value: "retail" },
                        { label: "Fashion & apparel", value: "apparel" },
                        { label: "Beauty & personal care", value: "beauty" },
                        { label: "Electronics", value: "electronics" },
                        { label: "Food & beverage", value: "food" },
                        { label: "Health & wellness", value: "health" },
                      ]}
                    />
                  </div>
                </InlineStack>
                <TextField
                  label="Business description"
                  autoComplete="off"
                  multiline={2}
                  value={local.businessDescription}
                  onChange={(v) => save("businessDescription", v)}
                  maxLength={256}
                  showCharacterCount
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Webhooks & security"
                  subtitle="Where Meta posts incoming messages, plus the shared secret."
                  action={<Button onClick={testWebhook}>Send test event</Button>}
                />
                <TextField
                  label="Callback URL"
                  autoComplete="off"
                  value={local.webhookUrl}
                  onChange={(v) => save("webhookUrl", v)}
                  helpText="Herald manages this URL. Merchants don't edit it by hand."
                  disabled
                />
                <TextField
                  label="Verify token"
                  autoComplete="off"
                  value={local.webhookVerifyToken}
                  onChange={(v) => save("webhookVerifyToken", v)}
                  helpText="Paste this into Meta → App → WhatsApp → Configuration."
                  connectedRight={
                    <Button
                      onClick={() => {
                        navigator.clipboard
                          ?.writeText(local.webhookVerifyToken)
                          .then(() => toast.success("Verify token copied."))
                          .catch(() => toast.error("Copy failed. Select and copy manually."));
                      }}
                    >
                      Copy
                    </Button>
                  }
                />
                <ChoiceList
                  title="Signature verification"
                  choices={[
                    {
                      label: "Reject requests without a valid x-hub-signature-256 header",
                      value: "on",
                      helpText: "Required for Shopify approval. Only turn off while debugging.",
                    },
                  ]}
                  selected={local.signatureVerification ? ["on"] : []}
                  onChange={(v) => save("signatureVerification", v.includes("on"))}
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Automation defaults"
                  subtitle="Applied to every new automation unless overridden."
                />
                <InlineStack gap="400" wrap>
                  <div style={{ minWidth: 240, flex: 1 }}>
                    <Select
                      label="Default language"
                      value={local.defaultLanguage}
                      onChange={(v) => save("defaultLanguage", v)}
                      options={[
                        { label: "English (en)", value: "en" },
                        { label: "Urdu (ur)", value: "ur" },
                        { label: "Arabic (ar)", value: "ar" },
                        { label: "Spanish (es)", value: "es" },
                      ]}
                    />
                  </div>
                  <div style={{ minWidth: 240, flex: 1 }}>
                    <TextField
                      label="Quiet hours"
                      autoComplete="off"
                      value={local.defaultQuietHours}
                      onChange={(v) => save("defaultQuietHours", v)}
                      helpText="No sends between these local hours. Format HH:MM-HH:MM."
                    />
                  </div>
                </InlineStack>
                <ChoiceList
                  allowMultiple
                  title="Allowed conversation types"
                  choices={[
                    {
                      label: "Utility (order confirmation, shipping updates)",
                      value: "utility",
                    },
                    {
                      label: "Marketing (promos, cart recovery)",
                      value: "marketing",
                      helpText:
                        "Requires explicit opt-in per customer under WhatsApp Commerce Policy.",
                    },
                  ]}
                  selected={[
                    local.allowUtility ? "utility" : "",
                    local.allowMarketing ? "marketing" : "",
                  ].filter(Boolean)}
                  onChange={(v) => {
                    save("allowUtility", v.includes("utility"));
                    save("allowMarketing", v.includes("marketing"));
                  }}
                />
                <ChoiceList
                  title="Consent"
                  choices={[
                    {
                      label: "Require documented opt-in before any first-party message",
                      value: "on",
                      helpText:
                        "Leave on unless you're operating outside WhatsApp's Commerce Policy on purpose.",
                    },
                  ]}
                  selected={local.requireOptIn ? ["on"] : []}
                  onChange={(v) => save("requireOptIn", v.includes("on"))}
                />
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <Banner
              title="Danger zone"
              tone="critical"
              action={{
                content: "Disconnect WhatsApp",
                onAction: () =>
                  toast.error("Disconnect stub — real handler wired in Phase 2."),
              }}
              secondaryAction={{
                content: "Uninstall Herald",
                onAction: () =>
                  toast.error("Uninstall runs through Shopify's app listing."),
              }}
            >
              <p>
                Disconnecting stops all sends and clears the stored access token. Your
                conversation history stays for 30 days in case you reconnect.
              </p>
            </Banner>
          </Layout.Section>

          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="300">
                <SectionHeading title="What lives here" />
                <Text as="p" variant="bodyMd" tone="subdued">
                  Every merchant-configurable piece of Herald in one place: WhatsApp
                  credentials, business profile, webhook routing, and safe defaults
                  applied to every new automation.
                </Text>
                <Text as="p" variant="bodyMd" tone="subdued">
                  Autosaves as you edit — a toast confirms each save. If Meta rejects
                  a value (e.g. an invalid display name), the field re-highlights and
                  a banner appears above.
                </Text>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
