import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { useFetcher, useLoaderData } from "@remix-run/react";
import {
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  Divider,
  Icon,
  InlineStack,
  Layout,
  Link,
  List,
  Modal,
  Page,
  Text,
  Tooltip,
} from "@shopify/polaris";
import { CheckCircleIcon, InfoIcon } from "@shopify/polaris-icons";
import { useCallback, useEffect, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { ConnectionStatus } from "../components/StatusBadge";
import { EmbeddedSignupButton } from "../components/EmbeddedSignupButton";
import { disconnect, getSafeConnection } from "../lib/connection.server";
import { useAppToast } from "../hooks/useAppToast";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const conn = await getSafeConnection(session.shop);
  return {
    // Empty configId keeps the Connect button in "setup pending" until the
    // Meta app id + Embedded Signup config are set in the env.
    metaAppId: process.env.META_APP_ID ?? "",
    metaConfigId: process.env.META_CONFIG_ID ?? "",
    connection: {
      connected: conn?.status === "connected",
      phone: conn?.phoneNumber ?? conn?.phoneNumberId ?? "",
      wabaId: conn?.wabaId ?? "",
    },
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  if (String(form.get("intent")) === "disconnect") {
    await disconnect(session.shop);
    return { ok: true, intent: "disconnect" };
  }
  return { ok: false };
};

export default function ConnectionRoute() {
  const { metaAppId, metaConfigId, connection } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const fetcher = useFetcher();
  const disconnectFetcher = useFetcher<typeof action>();
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const disconnecting = disconnectFetcher.state !== "idle";

  // Close the modal and confirm once the disconnect action returns.
  useEffect(() => {
    if (disconnectFetcher.state === "idle" && disconnectFetcher.data?.ok) {
      setConfirmDisconnect(false);
      toast.success("Disconnected. You can connect a different number now.");
    }
  }, [disconnectFetcher.state, disconnectFetcher.data, toast]);

  const doDisconnect = useCallback(() => {
    disconnectFetcher.submit({ intent: "disconnect" }, { method: "POST" });
  }, [disconnectFetcher]);

  const handleSignupResult = useCallback(
    (result: {
      code?: string;
      phoneNumberId?: string;
      wabaId?: string;
      coexistence?: boolean;
    }) => {
      toast.success("Connecting… finishing setup with Meta.");
      // Hand the code + ids to the backend to exchange for a permanent token.
      fetcher.submit(
        {
          intent: "embedded_signup",
          code: result.code ?? "",
          phoneNumberId: result.phoneNumberId ?? "",
          wabaId: result.wabaId ?? "",
          coexistence: result.coexistence ? "1" : "",
        },
        { method: "POST", action: "/api/whatsapp/exchange" },
      );
    },
    [fetcher, toast],
  );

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
                <InlineStack gap="150" blockAlign="center">
                  <SectionHeading title="WhatsApp Business Account" />
                  <Tooltip
                    width="wide"
                    preferredPosition="below"
                    content={
                      <BlockStack gap="150">
                        <Text as="p" variant="bodySm" fontWeight="semibold">
                          What happens when you connect
                        </Text>
                        <List>
                          <List.Item>Meta opens a secure popup — you stay signed in to Facebook.</List.Item>
                          <List.Item>Pick your business and WhatsApp number (or create one).</List.Item>
                          <List.Item>Herald receives the credentials and sets up the webhook automatically.</List.Item>
                          <List.Item>You're ready to send order confirmations, shipping updates, and replies.</List.Item>
                        </List>
                        <Text as="p" variant="bodySm" tone="subdued">
                          It's the same one-click flow the big WhatsApp apps use.
                        </Text>
                      </BlockStack>
                    }
                  >
                    <span style={{ display: "inline-flex", cursor: "help" }}>
                      <Icon source={InfoIcon} tone="subdued" />
                    </span>
                  </Tooltip>
                </InlineStack>
                <ConnectionStatus status={connection.connected ? "connected" : "disconnected"} />
              </InlineStack>

              {connection.connected ? (
                <BlockStack gap="400">
                  <Box background="bg-surface-success" borderRadius="200" padding="300">
                    <InlineStack gap="200" blockAlign="center" wrap={false} align="start">
                      <span style={{ display: "inline-flex", flex: "0 0 auto" }}>
                        <Icon source={CheckCircleIcon} tone="success" />
                      </span>
                      <Text as="span" variant="bodyMd" fontWeight="medium">
                        You're connected and ready to send messages.
                      </Text>
                    </InlineStack>
                  </Box>

                  <Box
                    borderColor="border"
                    borderWidth="025"
                    borderRadius="200"
                    padding="400"
                  >
                    <BlockStack gap="300">
                      <InlineStack align="space-between" blockAlign="center" gap="400">
                        <Text as="span" tone="subdued" variant="bodySm">
                          Phone number ID
                        </Text>
                        <Text as="span" variant="bodyMd" fontWeight="medium">
                          {connection.phone}
                        </Text>
                      </InlineStack>
                      {connection.wabaId ? (
                        <>
                          <Divider />
                          <InlineStack align="space-between" blockAlign="center" gap="400">
                            <Text as="span" tone="subdued" variant="bodySm">
                              WhatsApp Business Account ID
                            </Text>
                            <Text as="span" variant="bodyMd" fontWeight="medium">
                              {connection.wabaId}
                            </Text>
                          </InlineStack>
                        </>
                      ) : null}
                    </BlockStack>
                  </Box>

                  <InlineStack gap="200">
                    <Button variant="primary" url="/app/inbox">
                      Open inbox
                    </Button>
                    <Button
                      variant="tertiary"
                      tone="critical"
                      onClick={() => setConfirmDisconnect(true)}
                    >
                      Disconnect
                    </Button>
                  </InlineStack>
                </BlockStack>
              ) : (
                <BlockStack gap="400">
                  <Text as="p" variant="bodyMd">
                    One click connects your WhatsApp Business Account. Meta's popup walks
                    you through picking (or creating) your number — Herald receives the
                    credentials automatically. No developer console, no tokens to copy.
                  </Text>
                  <InlineStack>
                    <EmbeddedSignupButton
                      appId={metaAppId}
                      configId={metaConfigId}
                      onResult={handleSignupResult}
                    />
                  </InlineStack>

                  <Divider />

                  <BlockStack gap="200">
                    <Text as="h3" variant="headingSm">
                      Already using the WhatsApp Business app?
                    </Text>
                    <Text as="p" variant="bodyMd" tone="subdued">
                      Connect the number you already use in the WhatsApp Business app —
                      it keeps working in the app while Herald sends and receives through
                      the API (coexistence). No new SIM, and your chats stay put.
                    </Text>
                    <InlineStack>
                      <EmbeddedSignupButton
                        appId={metaAppId}
                        configId={metaConfigId}
                        onResult={handleSignupResult}
                        featureType="whatsapp_business_app_onboarding"
                        variant="secondary"
                      />
                    </InlineStack>
                    <Text as="p" variant="bodySm" tone="subdued">
                      Requires the WhatsApp Business app v2.24.17 or later. Linked
                      companion devices are signed out during setup, and you have 24
                      hours to sync chat history.
                    </Text>
                  </BlockStack>
                </BlockStack>
              )}

              {!metaConfigId ? (
                <Banner tone="info" title="Almost ready to connect">
                  <BlockStack gap="150">
                    <Text as="p" variant="bodyMd">
                      The one-click connect needs the Meta app id and an Embedded Signup
                      configuration set in the environment. Once those are in, this
                      button goes live.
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
      </Layout>

      <Modal
        open={confirmDisconnect}
        onClose={() => setConfirmDisconnect(false)}
        title="Disconnect WhatsApp?"
        primaryAction={{
          content: "Disconnect",
          destructive: true,
          onAction: doDisconnect,
          loading: disconnecting,
        }}
        secondaryActions={[
          { content: "Cancel", onAction: () => setConfirmDisconnect(false), disabled: disconnecting },
        ]}
      >
        <Modal.Section>
          <Text as="p" variant="bodyMd">
            Herald will stop sending and receiving messages for this store until you
            reconnect. Your WhatsApp number itself isn't affected — you can connect it
            again (or a different number) anytime.
          </Text>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
