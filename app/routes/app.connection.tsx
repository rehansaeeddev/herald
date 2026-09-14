import type { LoaderFunctionArgs } from "@remix-run/node";
import { useFetcher, useLoaderData } from "@remix-run/react";
import {
  Badge,
  Banner,
  BlockStack,
  Button,
  Card,
  Icon,
  InlineStack,
  Layout,
  Link,
  List,
  Page,
  Text,
} from "@shopify/polaris";
import { CheckCircleIcon } from "@shopify/polaris-icons";
import { useCallback } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { ConnectionStatus } from "../components/StatusBadge";
import { EmbeddedSignupButton } from "../components/EmbeddedSignupButton";
import { getSafeConnection } from "../lib/connection.server";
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

export default function ConnectionRoute() {
  const { metaAppId, metaConfigId, connection } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const fetcher = useFetcher();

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
                <InlineStack gap="150" blockAlign="center">
                  <Icon source={CheckCircleIcon} tone="base" />
                  <Text as="p" variant="bodyMd">
                    Connected as {connection.phone}. You're ready to send messages.
                  </Text>
                </InlineStack>
              ) : (
                <Text as="p" variant="bodyMd">
                  One click connects your WhatsApp Business Account. Meta's popup walks
                  you through picking (or creating) your number — Herald receives the
                  credentials automatically. No developer console, no tokens to copy.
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

        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="300">
              <SectionHeading title="What happens when you connect" />
              <List>
                <List.Item>Meta opens a secure popup — you stay signed in to Facebook.</List.Item>
                <List.Item>Pick your business and WhatsApp number (or create one).</List.Item>
                <List.Item>Herald receives the credentials and sets up the webhook automatically.</List.Item>
                <List.Item>You're ready to send order confirmations, shipping updates, and replies.</List.Item>
              </List>
              <Text as="p" tone="subdued" variant="bodySm">
                It's the same one-click flow the big WhatsApp apps use.
              </Text>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
