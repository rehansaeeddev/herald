import type { LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, useNavigate } from "react-router";
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  ChoiceList,
  Collapsible,
  Icon,
  InlineStack,
  Link,
  List,
  Page,
  ProgressBar,
  Text,
  TextField,
} from "@shopify/polaris";
import {
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from "@shopify/polaris-icons";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { WhatsAppPreview } from "../components/WhatsAppPreview";
import { EmbeddedSignupButton } from "../components/EmbeddedSignupButton";
import { getSafeConnection } from "../lib/connection.server";
import { useAppToast } from "../hooks/useAppToast";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const conn = await getSafeConnection(session.shop);
  return {
    metaAppId: process.env.META_APP_ID ?? "",
    metaConfigId: process.env.META_CONFIG_ID ?? "",
    connected: conn?.status === "connected",
    phone: conn?.phoneNumber ?? "",
  };
};

const DEFAULT_AUTOMATIONS = ["order_confirmation", "shipping_update"];
const TASK_COUNT = 3;

export default function WizardRoute() {
  const { metaAppId, metaConfigId, connected, phone } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const navigate = useNavigate();
  const fetcher = useFetcher();
  const testFetcher = useFetcher<{ ok: boolean; error?: string }>();
  const testSending = testFetcher.state !== "idle";

  const [automations, setAutomations] = useState<string[]>(DEFAULT_AUTOMATIONS);
  const [automationsOn, setAutomationsOn] = useState(false);
  const [testRecipient, setTestRecipient] = useState("");
  const [testSent, setTestSent] = useState(false);

  const done = useMemo(
    () => [connected, automationsOn, testSent] as const,
    [connected, automationsOn, testSent],
  );
  const doneCount = done.filter(Boolean).length;
  const firstIncomplete = done.findIndex((d) => !d);
  const allDone = doneCount === TASK_COUNT;

  // Which task row is expanded. Auto-advance to the first incomplete step as
  // steps complete; -1 = all collapsed.
  const [expanded, setExpanded] = useState<number>(firstIncomplete);
  useEffect(() => {
    setExpanded(firstIncomplete);
  }, [firstIncomplete]);

  const handleSignupResult = useCallback(
    (result: { code?: string; phoneNumberId?: string; wabaId?: string }) => {
      toast.success("Connecting… finishing setup with Meta.");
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

  const enableAutomations = () => {
    if (automations.length === 0) {
      toast.error("Pick at least one automation to enable.");
      return;
    }
    setAutomationsOn(true);
    toast.success(`${automations.length} automation${automations.length === 1 ? "" : "s"} enabled.`);
  };

  const sendTest = () => {
    const to = testRecipient.trim();
    if (!to) {
      toast.error("Enter a recipient WhatsApp number first.");
      return;
    }
    testFetcher.submit(
      { intent: "send_test", to, template: "hello_world", language: "en_US" },
      { method: "POST", action: "/api/whatsapp/send" },
    );
  };

  useEffect(() => {
    if (testFetcher.state === "idle" && testFetcher.data) {
      if (testFetcher.data.ok) {
        setTestSent(true);
        toast.success(`Test sent to ${testRecipient}.`);
      } else {
        toast.error(testFetcher.data.error ?? "Test send failed.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testFetcher.state, testFetcher.data]);

  const toggle = (i: number) => setExpanded((cur) => (cur === i ? -1 : i));

  return (
    <Page
      title="Set up Herald"
      subtitle="Finish these three steps to go live — about 2 minutes."
      backAction={{ content: "Dashboard", url: "/app" }}
      secondaryActions={[
        {
          content: "Skip for now",
          onAction: () => {
            toast.success("Skipped — resume from the Dashboard banner anytime.");
            navigate("/app");
          },
        },
      ]}
    >
      <BlockStack gap="500">
        <Card>
          <BlockStack gap="400">
            <InlineStack align="space-between" blockAlign="center">
              <Text as="h2" variant="headingMd">Setup guide</Text>
              <Text as="span" tone="subdued" variant="bodySm">
                {doneCount} of {TASK_COUNT} tasks complete
              </Text>
            </InlineStack>
            <ProgressBar progress={(doneCount / TASK_COUNT) * 100} size="small" tone="primary" />

            <BlockStack gap="0">
              <TaskRow
                index={0}
                title="Connect WhatsApp Business"
                summary={
                  done[0]
                    ? `Connected${phone ? ` as ${phone}` : ""}.`
                    : "One click — Meta handles the number and verification."
                }
                done={done[0]}
                expanded={expanded === 0}
                onToggle={() => toggle(0)}
              >
                <BlockStack gap="300">
                  <Text as="p" variant="bodyMd" tone="subdued">
                    A secure Meta popup opens — you stay signed in to Facebook, pick or
                    create your WhatsApp number, and Herald receives the credentials and
                    wires the webhook automatically. Nothing to copy.
                  </Text>
                  {done[0] ? (
                    <Text as="p" variant="bodyMd">You’re connected and ready for the next step.</Text>
                  ) : (
                    <>
                      <List>
                        <List.Item>Stay signed in to Facebook in the popup.</List.Item>
                        <List.Item>Choose your business and WhatsApp number.</List.Item>
                        <List.Item>Herald sets up credentials + webhook for you.</List.Item>
                      </List>
                      <InlineStack>
                        <EmbeddedSignupButton
                          appId={metaAppId}
                          configId={metaConfigId}
                          onResult={handleSignupResult}
                        />
                      </InlineStack>
                      {!metaConfigId ? (
                        <Banner tone="info" title="Almost ready to connect">
                          <BlockStack gap="150">
                            <Text as="p" variant="bodyMd">
                              One-click connect needs the Meta app id and Embedded Signup
                              config in the environment. Once set, this goes live.
                            </Text>
                            <Link url="https://developers.facebook.com/docs/whatsapp/embedded-signup" target="_blank">
                              About Embedded Signup
                            </Link>
                          </BlockStack>
                        </Banner>
                      ) : null}
                    </>
                  )}
                </BlockStack>
              </TaskRow>

              <TaskRow
                index={1}
                title="Turn on your first automations"
                summary={
                  done[1]
                    ? `${automations.length} automation${automations.length === 1 ? "" : "s"} enabled.`
                    : "Order confirmations and shipping updates, on by default."
                }
                done={done[1]}
                expanded={expanded === 1}
                onToggle={() => toggle(1)}
              >
                <BlockStack gap="300">
                  <Text as="p" variant="bodyMd" tone="subdued">
                    Start with sensible defaults — you can tweak copy, delays and
                    discounts anytime on the Automations page.
                  </Text>
                  <ChoiceList
                    allowMultiple
                    title="Enable"
                    titleHidden
                    choices={[
                      { label: "Order confirmations", value: "order_confirmation", helpText: "Fires when Shopify writes a paid order." },
                      { label: "Shipping updates", value: "shipping_update", helpText: "Includes the tracking link on fulfillment." },
                      { label: "Abandoned cart recovery", value: "abandoned_cart", helpText: "3 messages at 1h / 12h / 24h, discount on message 2." },
                      { label: "Back-in-stock alerts", value: "back_in_stock", helpText: "Notifies subscribers when a variant is back." },
                    ]}
                    selected={automations}
                    onChange={setAutomations}
                  />
                  <InlineStack>
                    <Button variant="primary" onClick={enableAutomations}>
                      {done[1] ? "Update automations" : "Enable automations"}
                    </Button>
                  </InlineStack>
                </BlockStack>
              </TaskRow>

              <TaskRow
                index={2}
                title="Send yourself a test"
                summary={
                  done[2]
                    ? "Test delivered — the pipeline works end to end."
                    : "Confirm Meta → Herald → your phone in one send."
                }
                done={done[2]}
                expanded={expanded === 2}
                onToggle={() => toggle(2)}
                last
              >
                <BlockStack gap="300">
                  <Text as="p" variant="bodyMd" tone="subdued">
                    Sends the approved <code>hello_world</code> template. The recipient must
                    be a verified test recipient on your WhatsApp number.
                  </Text>
                  <TextField
                    label="Recipient WhatsApp number"
                    autoComplete="off"
                    value={testRecipient}
                    onChange={setTestRecipient}
                    placeholder="e.g. 923001234567 (country code, no +)"
                    inputMode="tel"
                    disabled={!done[0]}
                    helpText={!done[0] ? "Connect WhatsApp first." : undefined}
                  />
                  <InlineStack align="start">
                    <Button variant="primary" onClick={sendTest} loading={testSending} disabled={!done[0]}>
                      Send test message
                    </Button>
                  </InlineStack>
                  <WhatsAppPreview
                    header="Preview — a sample order confirmation"
                    messages={[
                      {
                        from: "business",
                        text: "Hi Ali! Thanks for your order at Oveelab. Order #1042 for PKR 3,890 is confirmed. We'll message you again when it ships.",
                        time: "Now",
                        template: true,
                      },
                    ]}
                  />
                </BlockStack>
              </TaskRow>
            </BlockStack>
          </BlockStack>
        </Card>

        {allDone ? (
          <Card>
            <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
              <InlineStack gap="200" blockAlign="center">
                <Icon source={CheckCircleIcon} tone="success" />
                <BlockStack gap="050">
                  <Text as="h3" variant="headingSm">You’re all set</Text>
                  <Text as="p" tone="subdued" variant="bodySm">
                    Herald is live. Head to the Dashboard to see activity roll in.
                  </Text>
                </BlockStack>
              </InlineStack>
              <Button variant="primary" onClick={() => navigate("/app")}>
                Go to dashboard
              </Button>
            </InlineStack>
          </Card>
        ) : null}
      </BlockStack>
    </Page>
  );
}

/** One collapsible task row in the setup guide. */
function TaskRow({
  index,
  title,
  summary,
  done,
  expanded,
  onToggle,
  last,
  children,
}: {
  index: number;
  title: string;
  summary: string;
  done: boolean;
  expanded: boolean;
  onToggle: () => void;
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <Box borderBlockEndWidth={last ? "0" : "025"} borderColor="border">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        style={{ all: "unset", display: "block", width: "100%", cursor: "pointer" }}
      >
        <Box paddingBlock="300">
          <InlineStack align="space-between" blockAlign="center" gap="300" wrap={false}>
            <InlineStack gap="300" blockAlign="center" wrap={false}>
              {done ? (
                <Icon source={CheckCircleIcon} tone="success" />
              ) : (
                <StepCircle n={index + 1} active={expanded} />
              )}
              <BlockStack gap="050">
                <Text as="span" variant="bodyMd" fontWeight="semibold">{title}</Text>
                {!expanded ? (
                  <Text as="span" tone="subdued" variant="bodySm">{summary}</Text>
                ) : null}
              </BlockStack>
            </InlineStack>
            <InlineStack gap="200" blockAlign="center">
              {done ? <Badge tone="success">Done</Badge> : null}
              <Icon source={expanded ? ChevronUpIcon : ChevronDownIcon} tone="subdued" />
            </InlineStack>
          </InlineStack>
        </Box>
      </button>
      <Collapsible id={`task-${index}`} open={expanded}>
        {/* Indent the body to line up under the title (past the status circle). */}
        <Box paddingInlineStart="800" paddingBlockEnd="400">
          {children}
        </Box>
      </Collapsible>
    </Box>
  );
}

/** A numbered step circle for incomplete tasks. */
function StepCircle({ n, active }: { n: number; active: boolean }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: 20,
        height: 20,
        borderRadius: "50%",
        fontSize: 11,
        fontWeight: 600,
        color: active ? "var(--p-color-text)" : "var(--p-color-text-subdued)",
        border: `1.5px solid ${active ? "var(--p-color-border-emphasis)" : "var(--p-color-border)"}`,
      }}
    >
      {n}
    </span>
  );
}
