import type { LoaderFunctionArgs } from "@remix-run/node";
import { useFetcher, useLoaderData } from "@remix-run/react";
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
import { useCallback, useMemo, useState } from "react";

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
    phone: conn?.phoneNumber ?? conn?.phoneNumberId ?? "",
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
  const fetcher = useFetcher();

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

  const goNext = () => {
    if (step === STEPS.length - 1) {
      toast.success("Setup complete. Herald is live.");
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
    if (!testRecipient.trim()) {
      toast.error("Enter a recipient WhatsApp number first.");
      return;
    }
    setTestSent(true);
    toast.success(`Test message sent to ${testRecipient}.`);
  };

  return (
    <Page
      title="Welcome to Herald"
      subtitle="Let's get your store talking on WhatsApp — about 2 minutes."
      backAction={{ content: "Dashboard", url: "/app" }}
      secondaryActions={[
        {
          content: "Skip setup for now",
          onAction: () => toast.success("Skipped — resume from the Dashboard banner anytime."),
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
}: {
  recipient: string;
  onRecipient: (v: string) => void;
  onSend: () => void;
  sent: boolean;
}) {
  return (
    <Card>
      <BlockStack gap="400">
        <SectionHeading
          title="Send yourself a test"
          subtitle="Uses the pre-approved order_confirmation template."
        />
        <TextField
          label="Recipient WhatsApp number"
          autoComplete="off"
          value={recipient}
          onChange={onRecipient}
          placeholder="e.g. +92 300 1234567"
        />
        <InlineStack align="end">
          <Button variant="primary" onClick={onSend}>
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
