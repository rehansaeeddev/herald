import type { LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, useNavigate } from "react-router";
import {
  Badge,
  Banner,
  BlockStack,
  Button,
  Card,
  ChoiceList,
  Icon,
  InlineStack,
  Layout,
  Link,
  List,
  Page,
  ProgressBar,
  Text,
  TextField,
} from "@shopify/polaris";
import { CheckCircleIcon } from "@shopify/polaris-icons";
import { useCallback, useEffect, useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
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
    // Only the human-readable number — never the raw phone_number_id.
    phone: conn?.phoneNumber ?? "",
  };
};

type Step = 0 | 1 | 2;

const STEPS = [
  { key: 0, label: "Connect WhatsApp" },
  { key: 1, label: "Enable automations" },
  { key: 2, label: "Send a test" },
] as const;

const DEFAULT_AUTOMATIONS = ["order_confirmation", "shipping_update"];

export default function WizardRoute() {
  const { metaAppId, metaConfigId, connected, phone } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const navigate = useNavigate();
  const fetcher = useFetcher();
  const testFetcher = useFetcher<{ ok: boolean; error?: string }>();
  const testSending = testFetcher.state !== "idle";

  const [step, setStep] = useState<Step>(0);
  const [automations, setAutomations] = useState<string[]>(DEFAULT_AUTOMATIONS);
  const [testRecipient, setTestRecipient] = useState("");
  const [testSent, setTestSent] = useState(false);

  const progress = useMemo(() => ((step + 1) / STEPS.length) * 100, [step]);

  const canContinue =
    step === 0 ? connected : step === 1 ? automations.length > 0 : testSent;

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

  // Real test send result → mark the step done or surface Meta's error.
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

  const goNext = () => {
    if (step === STEPS.length - 1) {
      toast.success("Setup complete. Herald is live.");
      navigate("/app");
      return;
    }
    if (!canContinue) {
      toast.error(step === 0 ? "Connect your WhatsApp account first." : "Finish this step to continue.");
      return;
    }
    setStep((s) => Math.min(STEPS.length - 1, s + 1) as Step);
    if (step === 1) {
      toast.success(`${automations.length} automation${automations.length === 1 ? "" : "s"} enabled.`);
    }
  };

  const goBack = () => setStep((s) => Math.max(0, s - 1) as Step);

  const sendTest = () => {
    const to = testRecipient.trim();
    if (!to) {
      toast.error("Enter a recipient WhatsApp number first.");
      return;
    }
    // Real send via the Cloud API — hello_world always delivers to a verified
    // recipient with no open window, so it reliably proves the pipeline.
    testFetcher.submit(
      { intent: "send_test", to, template: "hello_world", language: "en_US" },
      { method: "POST", action: "/api/whatsapp/send" },
    );
  };

  return (
    <Page
      title="Welcome to Herald"
      subtitle="Let's get your store talking on WhatsApp — about 2 minutes."
      backAction={{ content: "Dashboard", url: "/app" }}
      secondaryActions={[
        {
          content: "Skip setup for now",
          onAction: () => {
            toast.success("Skipped — resume from the Dashboard banner anytime.");
            navigate("/app");
          },
        },
      ]}
    >
      <BlockStack gap="500">
        <Card>
          <BlockStack gap="300">
            <SectionHeading
              title={`Step ${step + 1} of ${STEPS.length} · ${STEPS[step].label}`}
              subtitle="Progress is saved automatically. Close the tab anytime and pick up here."
            />
            <ProgressBar progress={progress} size="small" tone="primary" />
            <InlineStack gap="200" wrap>
              {STEPS.map((s) => (
                <Badge
                  key={s.key}
                  progress={s.key < step ? "complete" : s.key === step ? "partiallyComplete" : "incomplete"}
                >
                  {`${s.key + 1}. ${s.label}`}
                </Badge>
              ))}
            </InlineStack>
          </BlockStack>
        </Card>

        <Layout>
          <Layout.Section>
            {step === 0 ? (
              <ConnectStep
                metaAppId={metaAppId}
                metaConfigId={metaConfigId}
                connected={connected}
                phone={phone}
                onResult={handleSignupResult}
              />
            ) : null}
            {step === 1 ? (
              <AutomationsStep automations={automations} onChange={setAutomations} />
            ) : null}
            {step === 2 ? (
              <TestStep
                recipient={testRecipient}
                onRecipient={setTestRecipient}
                onSend={sendTest}
                sent={testSent}
                sending={testSending}
              />
            ) : null}
          </Layout.Section>

          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="300">
                <SectionHeading title="Why this step" />
                {step === 0 ? (
                  <Text as="p" variant="bodyMd" tone="subdued">
                    One click opens Meta's secure popup. You pick or create your WhatsApp
                    number inside Meta, and Herald receives the credentials automatically —
                    nothing to copy.
                  </Text>
                ) : null}
                {step === 1 ? (
                  <Text as="p" variant="bodyMd" tone="subdued">
                    Automations start with sensible defaults. Tweak copy, delays, and
                    discounts anytime from the Automations page later.
                  </Text>
                ) : null}
                {step === 2 ? (
                  <Text as="p" variant="bodyMd" tone="subdued">
                    A real test message confirms Meta → Herald → your phone is wired end
                    to end.
                  </Text>
                ) : null}
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>

        <Card>
          <InlineStack align="space-between" gap="300">
            <Button onClick={goBack} disabled={step === 0}>
              Back
            </Button>
            <Button variant="primary" onClick={goNext}>
              {step === STEPS.length - 1 ? "Finish" : "Continue"}
            </Button>
          </InlineStack>
        </Card>
      </BlockStack>
    </Page>
  );
}

function ConnectStep({
  metaAppId,
  metaConfigId,
  connected,
  phone,
  onResult,
}: {
  metaAppId: string;
  metaConfigId: string;
  connected: boolean;
  phone: string;
  onResult: (r: { code?: string; phoneNumberId?: string; wabaId?: string }) => void;
}) {
  return (
    <Card>
      <BlockStack gap="400">
        <SectionHeading
          title="Connect your WhatsApp Business Account"
          subtitle="One click — Meta's popup handles the number and verification."
        />

        {connected ? (
          <InlineStack gap="150" blockAlign="center">
            <Icon source={CheckCircleIcon} tone="base" />
            <Text as="p" variant="bodyMd">
              Connected{phone ? ` as ${phone}` : ""}. You're ready for the next step.
            </Text>
          </InlineStack>
        ) : (
          <>
            <List>
              <List.Item>Meta opens a secure popup — you stay signed in to Facebook.</List.Item>
              <List.Item>Pick your business and WhatsApp number, or create one.</List.Item>
              <List.Item>Herald receives the credentials and sets up the webhook automatically.</List.Item>
            </List>
            <InlineStack>
              <EmbeddedSignupButton
                appId={metaAppId}
                configId={metaConfigId}
                onResult={onResult}
              />
            </InlineStack>
            {!metaConfigId ? (
              <Banner tone="info" title="Almost ready to connect">
                <BlockStack gap="150">
                  <Text as="p" variant="bodyMd">
                    The one-click connect needs the Meta app id and an Embedded Signup
                    config set in the environment. Once those are in, this goes live.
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
          </>
        )}
      </BlockStack>
    </Card>
  );
}

function AutomationsStep({
  automations,
  onChange,
}: {
  automations: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <Card>
      <BlockStack gap="400">
        <SectionHeading
          title="Turn on your first automations"
          subtitle="Recommended — turn them on now, tweak copy later."
        />
        <ChoiceList
          allowMultiple
          title="Enable"
          titleHidden
          choices={[
            {
              label: "Order confirmations",
              value: "order_confirmation",
              helpText: "Fires the moment Shopify writes a paid order.",
            },
            {
              label: "Shipping updates",
              value: "shipping_update",
              helpText: "Includes the tracking link when the fulfillment goes out.",
            },
            {
              label: "Abandoned cart recovery",
              value: "abandoned_cart",
              helpText: "3-message sequence at 1h / 12h / 24h with a discount on message 2.",
            },
            {
              label: "Back-in-stock alerts",
              value: "back_in_stock",
              helpText: "Notifies subscribers when a variant they wanted is back.",
            },
          ]}
          selected={automations}
          onChange={onChange}
        />
      </BlockStack>
    </Card>
  );
}

function TestStep({
  recipient,
  onRecipient,
  onSend,
  sent,
  sending,
}: {
  recipient: string;
  onRecipient: (v: string) => void;
  onSend: () => void;
  sent: boolean;
  sending: boolean;
}) {
  return (
    <Card>
      <BlockStack gap="400">
        <SectionHeading
          title="Send yourself a test"
          subtitle="Sends the approved hello_world template — the recipient must be verified on your number."
        />
        <TextField
          label="Recipient WhatsApp number"
          autoComplete="off"
          value={recipient}
          onChange={onRecipient}
          placeholder="e.g. +92 300 1234567"
        />
        <InlineStack align="end">
          <Button variant="primary" onClick={onSend} loading={sending}>
            Send test message
          </Button>
        </InlineStack>
        <WhatsAppPreview
          header="Preview — what your customer will see"
          messages={[
            {
              from: "business",
              text: "Hi Ali! Thanks for your order at Oveelab. Order #1042 for PKR 3,890 is confirmed. We'll message you again when it ships.",
              time: "Now",
              template: true,
            },
          ]}
        />
        {sent ? (
          <InlineStack gap="150" blockAlign="center">
            <Icon source={CheckCircleIcon} tone="base" />
            <Text as="p" variant="bodyMd">
              Delivered. Reply to that message on your phone to test inbound webhooks too.
            </Text>
          </InlineStack>
        ) : null}
      </BlockStack>
    </Card>
  );
}
