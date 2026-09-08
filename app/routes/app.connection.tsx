import type { LoaderFunctionArgs } from "@remix-run/node";
import { useFetcher, useLoaderData } from "@remix-run/react";
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  Collapsible,
  InlineStack,
  Layout,
  Link,
  Page,
  Text,
  TextField,
} from "@shopify/polaris";
import { useCallback, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { ConnectionStatus } from "../components/StatusBadge";
import { EmbeddedSignupButton } from "../components/EmbeddedSignupButton";
import { MetaSetupGuide } from "../components/MetaSetupGuide";
import { getSafeConnection } from "../lib/connection.server";
import { useAppToast } from "../hooks/useAppToast";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const conn = await getSafeConnection(session.shop);
  return {
    // Empty configId keeps the Embedded Signup button in "setup pending" until
    // Meta grants Tech Provider status and you add META_CONFIG_ID to the env.
    metaAppId: process.env.META_APP_ID ?? "",
    metaConfigId: process.env.META_CONFIG_ID ?? "",
    connection: {
      connected: conn?.status === "connected",
      phone: conn?.phoneNumber ?? conn?.phoneNumberId ?? "",
      wabaId: conn?.wabaId ?? "",
    },
  };
};

export default function ConnectionRoute() {
  const { metaAppId, metaConfigId, connection } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const fetcher = useFetcher();

  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [wabaId, setWabaId] = useState("");
  const [accessToken, setAccessToken] = useState("");

  const handleSignupResult = useCallback(
    (result: { code?: string; phoneNumberId?: string; wabaId?: string }) => {
      toast.success("Connecting… finishing setup with Meta.");
      // Hand the code + ids to the backend to exchange for a permanent token.
      fetcher.submit(
        {
          intent: "embedded_signup",
          code: result.code ?? "",
          phoneNumberId: result.phoneNumberId ?? "",
          wabaId: result.wabaId ?? "",
        },
        { method: "POST", action: "/api/whatsapp/exchange" },
      );
    },
    [fetcher, toast],
  );

  const saveManual = () => {
    if (!phoneNumberId.trim() || !wabaId.trim() || !accessToken.trim()) {
      toast.error("All three fields are required.");
      return;
    }
    fetcher.submit(
      {
        intent: "manual",
        phoneNumberId: phoneNumberId.trim(),
        wabaId: wabaId.trim(),
        accessToken: accessToken.trim(),
      },
      { method: "POST", action: "/api/whatsapp/exchange" },
    );
    toast.success("Credentials saved. Verifying with Meta…");
  };

  return (
    <Page
      title="Connection"
      subtitle="Link your WhatsApp Business Account so Herald can send and receive messages."
      backAction={{ content: "Dashboard", url: "/app" }}
    >
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <InlineStack align="space-between" blockAlign="center">
                <SectionHeading title="WhatsApp Business Account" />
                <ConnectionStatus status={connection.connected ? "connected" : "disconnected"} />
              </InlineStack>

              {connection.connected ? (
                <Banner tone="success">
                  <p>Connected as {connection.phone}. You're ready to send messages.</p>
                </Banner>
              ) : (
                <Text as="p" variant="bodyMd">
                  Connect your WhatsApp Business Account to start sending order
                  confirmations, shipping updates, and replies to your customers. The
                  popup walks you through picking (or creating) your number inside Meta —
                  no copy-pasting.
                </Text>
              )}

              <InlineStack gap="300" blockAlign="center">
                <EmbeddedSignupButton
                  appId={metaAppId}
                  configId={metaConfigId}
                  onResult={handleSignupResult}
                  disabled={connection.connected}
                />
                {connection.connected ? (
                  <Button
                    tone="critical"
                    variant="tertiary"
                    onClick={() => toast.error("Disconnect stub — wired in Phase 2.")}
                  >
                    Disconnect
                  </Button>
                ) : null}
              </InlineStack>

              {!metaConfigId ? (
                <Banner tone="info" title="One-click connect is almost ready">
                  <BlockStack gap="150">
                    <Text as="p" variant="bodyMd">
                      The clean "Connect" popup needs Meta to approve Herald as a Tech
                      Provider (Facebook Login for Business + Embedded Signup config).
                      Until then, use the manual option below.
                    </Text>
                    <Link
                      url="https://developers.facebook.com/docs/whatsapp/embedded-signup"
                      target="_blank"
                    >
                      About Embedded Signup
                    </Link>
                  </BlockStack>
                </Banner>
              ) : null}
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <InlineStack align="space-between" blockAlign="center">
                <BlockStack gap="050">
                  <Text as="span" variant="bodyMd" fontWeight="semibold">
                    Connect manually with API credentials
                  </Text>
                  <Text as="span" tone="subdued" variant="bodySm">
                    For merchants who already have a Meta app, or while one-click is pending.
                  </Text>
                </BlockStack>
                <Button
                  variant="tertiary"
                  disclosure={advancedOpen ? "up" : "down"}
                  ariaExpanded={advancedOpen}
                  ariaControls="manual-connect"
                  onClick={() => setAdvancedOpen((o) => !o)}
                >
                  {advancedOpen ? "Hide" : "Show"}
                </Button>
              </InlineStack>

              <Collapsible
                id="manual-connect"
                open={advancedOpen}
                transition={{ duration: "200ms", timingFunction: "ease-in-out" }}
              >
                <BlockStack gap="400">
                  <MetaSetupGuide />
                  <TextField
                    label="Phone number ID"
                    autoComplete="off"
                    value={phoneNumberId}
                    onChange={setPhoneNumberId}
                    placeholder="e.g. 106540121234567"
                  />
                  <TextField
                    label="WhatsApp Business account ID"
                    autoComplete="off"
                    value={wabaId}
                    onChange={setWabaId}
                    placeholder="e.g. 104912341234582"
                  />
                  <TextField
                    label="Permanent access token"
                    autoComplete="off"
                    type="password"
                    value={accessToken}
                    onChange={setAccessToken}
                    placeholder="Paste your System User token"
                    helpText="Encrypted before storage, never shown again after saving."
                  />
                  <InlineStack align="end">
                    <Button variant="primary" onClick={saveManual}>
                      Save & verify
                    </Button>
                  </InlineStack>
                </BlockStack>
              </Collapsible>
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="300">
              <SectionHeading title="Why one-click is better" />
              <Text as="p" variant="bodyMd" tone="subdued">
                Embedded Signup lets merchants pick or create their WhatsApp number
                inside Meta's own popup. Herald receives the credentials automatically —
                no developer console, no token copying, no webhook setup by hand.
              </Text>
              <Text as="p" variant="bodyMd" tone="subdued">
                It's the same flow the big WhatsApp apps use. The manual option stays as
                a fallback for technical merchants.
              </Text>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
