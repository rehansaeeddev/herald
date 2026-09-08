import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  ChoiceList,
  InlineStack,
  Layout,
  Link,
  Page,
  ProgressBar,
  Select,
  Text,
  TextField,
} from "@shopify/polaris";
import { useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { WhatsAppPreview } from "../components/WhatsAppPreview";
import { MetaSetupGuide } from "../components/MetaSetupGuide";
import { useAppToast } from "../hooks/useAppToast";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

type Step = 0 | 1 | 2 | 3;

const STEPS = [
  { key: 0, label: "Connect WhatsApp" },
  { key: 1, label: "Verify number" },
  { key: 2, label: "Enable automations" },
  { key: 3, label: "Send a test" },
] as const;

const DEFAULT_AUTOMATIONS = ["order_confirmation", "shipping_update"];

export default function WizardRoute() {
  const toast = useAppToast();

  const [step, setStep] = useState<Step>(0);
  const [path, setPath] = useState<"have" | "create">("have");
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [wabaId, setWabaId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [countryCode, setCountryCode] = useState("+92");
  const [phoneLocal, setPhoneLocal] = useState("");
  const [otp, setOtp] = useState("");
  const [automations, setAutomations] = useState<string[]>(DEFAULT_AUTOMATIONS);
  const [testRecipient, setTestRecipient] = useState("");
  const [testSent, setTestSent] = useState(false);

  const progress = useMemo(() => ((step + 1) / STEPS.length) * 100, [step]);

  const canContinue =
    step === 0
      ? path === "create" || (phoneNumberId.trim() && wabaId.trim() && accessToken.trim())
      : step === 1
        ? phoneLocal.trim().length >= 8 && otp.trim().length >= 4
        : step === 2
          ? automations.length > 0
          : testSent;

  const goNext = () => {
    if (step === 3) {
      toast.success("Setup complete. Herald is live.");
      return;
    }
    if (!canContinue) {
      toast.error("Fill in the required fields to continue.");
      return;
    }
    setStep((s) => Math.min(3, s + 1) as Step);
    if (step === 0) toast.success("Credentials saved. On to verification.");
    if (step === 1) toast.success("Number verified.");
    if (step === 2) toast.success(`${automations.length} automation${automations.length === 1 ? "" : "s"} enabled.`);
  };

  const goBack = () => setStep((s) => Math.max(0, s - 1) as Step);

  const sendTest = () => {
    if (!testRecipient.trim()) {
      toast.error("Enter a recipient WhatsApp number first.");
      return;
    }
    setTestSent(true);
    toast.success(`Test message sent to ${countryCode} ${testRecipient}.`);
  };

  return (
    <Page
      title="Welcome to Herald"
      subtitle="Let's get your store talking on WhatsApp — about 5 minutes."
      backAction={{ content: "Dashboard", url: "/app" }}
      secondaryActions={[
        {
          content: "Skip setup for now",
          onAction: () => toast.success("Skipped — you can resume from the Dashboard banner."),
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
                <Badge key={s.key} tone={s.key < step ? "success" : s.key === step ? "info" : undefined}>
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
                path={path}
                onPath={setPath}
                phoneNumberId={phoneNumberId}
                onPhoneNumberId={setPhoneNumberId}
                wabaId={wabaId}
                onWabaId={setWabaId}
                accessToken={accessToken}
                onAccessToken={setAccessToken}
              />
            ) : null}
            {step === 1 ? (
              <VerifyStep
                countryCode={countryCode}
                onCountryCode={setCountryCode}
                phoneLocal={phoneLocal}
                onPhoneLocal={setPhoneLocal}
                otp={otp}
                onOtp={setOtp}
                onSendCode={() =>
                  phoneLocal.trim().length >= 8
                    ? toast.success(`6-digit code sent to ${countryCode} ${phoneLocal}.`)
                    : toast.error("Enter your number first.")
                }
              />
            ) : null}
            {step === 2 ? (
              <AutomationsStep automations={automations} onChange={setAutomations} />
            ) : null}
            {step === 3 ? (
              <TestStep
                countryCode={countryCode}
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
                <SectionHeading title="Why we need this" />
                {step === 0 ? (
                  <Text as="p" variant="bodyMd" tone="subdued">
                    Herald talks to Meta on your behalf. These three values scope every
                    call to your WhatsApp Business account only. The token is encrypted
                    before storage and never shown again once saved.
                  </Text>
                ) : null}
                {step === 1 ? (
                  <Text as="p" variant="bodyMd" tone="subdued">
                    Meta sends a 6-digit code by SMS or voice call to prove the number
                    is really yours. Keep the SIM in a phone that can receive it.
                  </Text>
                ) : null}
                {step === 2 ? (
                  <Text as="p" variant="bodyMd" tone="subdued">
                    Automations you enable now start with sensible defaults. You can
                    tweak copy, delays and discounts anytime from Automations.
                  </Text>
                ) : null}
                {step === 3 ? (
                  <Text as="p" variant="bodyMd" tone="subdued">
                    A real test message from your registered number confirms Meta →
                    Herald → your phone is wired end-to-end.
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
            <InlineStack gap="200">
              <Button
                variant="tertiary"
                onClick={() =>
                  toast.success(
                    "Progress saved. You can resume from the Dashboard banner anytime.",
                  )
                }
              >
                Save draft
              </Button>
              <Button variant="primary" onClick={goNext}>
                {step === 3 ? "Finish" : step === 0 ? "Verify & continue" : "Continue"}
              </Button>
            </InlineStack>
          </InlineStack>
        </Card>
      </BlockStack>
    </Page>
  );
}

function ConnectStep({
  path,
  onPath,
  phoneNumberId,
  onPhoneNumberId,
  wabaId,
  onWabaId,
  accessToken,
  onAccessToken,
}: {
  path: "have" | "create";
  onPath: (p: "have" | "create") => void;
  phoneNumberId: string;
  onPhoneNumberId: (v: string) => void;
  wabaId: string;
  onWabaId: (v: string) => void;
  accessToken: string;
  onAccessToken: (v: string) => void;
}) {
  return (
    <Card>
      <BlockStack gap="400">
        <SectionHeading
          title="Connect your WhatsApp Business account"
          subtitle="Two paths — pick the one that matches where you are."
        />

        <InlineStack gap="300" wrap>
          <ChoiceCard
            selected={path === "have"}
            title="I have a WhatsApp Business account"
            detail="Paste your Meta Cloud API credentials below."
            onSelect={() => onPath("have")}
          />
          <ChoiceCard
            selected={path === "create"}
            title="I need to create one"
            detail="Herald walks you through Meta's free setup."
            onSelect={() => onPath("create")}
          />
        </InlineStack>

        <MetaSetupGuide />

        {path === "have" ? (
          <BlockStack gap="400">
            <InlineStack gap="400" wrap>
              <div style={{ minWidth: 260, flex: 1 }}>
                <TextField
                  label="Phone number ID"
                  autoComplete="off"
                  value={phoneNumberId}
                  onChange={onPhoneNumberId}
                  placeholder="e.g. 106540121234567"
                />
              </div>
              <div style={{ minWidth: 260, flex: 1 }}>
                <TextField
                  label="WhatsApp Business account ID"
                  autoComplete="off"
                  value={wabaId}
                  onChange={onWabaId}
                  placeholder="e.g. 104912341234582"
                />
              </div>
            </InlineStack>
            <TextField
              label="Permanent access token"
              autoComplete="off"
              type="password"
              value={accessToken}
              onChange={onAccessToken}
              placeholder="Paste your token from Meta Business settings"
              helpText="Generate a System User token so it never expires."
            />
            <Text as="span" variant="bodySm">
              <Link
                url="https://developers.facebook.com/docs/whatsapp/business-management-api/get-started/"
                target="_blank"
              >
                Where do I find these?
              </Link>
            </Text>
            <Banner tone="info">
              <p>
                Your token is encrypted before it's stored, and never shown again after
                this page. Rotate anytime from Settings.
              </p>
            </Banner>
          </BlockStack>
        ) : (
          <Banner tone="info" title="We'll walk you through Meta's setup">
            <BlockStack gap="200">
              <Text as="p" variant="bodyMd">
                Continue to the next step and Herald will pop out to Meta for Developers,
                help you create an app, register a phone number, and generate a permanent
                token — then bring you right back here.
              </Text>
              <Text as="span" tone="subdued" variant="bodySm">
                Takes about 10 minutes. You'll need a phone that can receive SMS or a
                voice call for verification.
              </Text>
            </BlockStack>
          </Banner>
        )}
      </BlockStack>
    </Card>
  );
}

function VerifyStep({
  countryCode,
  onCountryCode,
  phoneLocal,
  onPhoneLocal,
  otp,
  onOtp,
  onSendCode,
}: {
  countryCode: string;
  onCountryCode: (v: string) => void;
  phoneLocal: string;
  onPhoneLocal: (v: string) => void;
  otp: string;
  onOtp: (v: string) => void;
  onSendCode: () => void;
}) {
  return (
    <Card>
      <BlockStack gap="400">
        <SectionHeading
          title="Verify your business phone number"
          subtitle="Meta sends a 6-digit code to prove the number is really yours."
        />
        <InlineStack gap="300" wrap={false}>
          <div style={{ width: 120 }}>
            <Select
              label="Country"
              value={countryCode}
              onChange={onCountryCode}
              options={[
                { label: "PK +92", value: "+92" },
                { label: "US +1", value: "+1" },
                { label: "UK +44", value: "+44" },
                { label: "AE +971", value: "+971" },
              ]}
            />
          </div>
          <div style={{ flex: 1 }}>
            <TextField
              label="Phone number"
              autoComplete="off"
              value={phoneLocal}
              onChange={onPhoneLocal}
              placeholder="Enter without the leading 0"
              connectedRight={<Button onClick={onSendCode}>Send code</Button>}
            />
          </div>
        </InlineStack>
        <TextField
          label="Verification code"
          autoComplete="off"
          value={otp}
          onChange={onOtp}
          placeholder="6 digits"
          maxLength={6}
        />
        <Text as="span" tone="subdued" variant="bodySm">
          Didn't get it? Resend by voice call after 60 seconds.
        </Text>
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
          subtitle="Recommended — turn them on now, tweak copy later from Automations."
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
  countryCode,
  recipient,
  onRecipient,
  onSend,
  sent,
}: {
  countryCode: string;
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
        <InlineStack gap="300" wrap={false}>
          <Box minWidth="120px">
            <TextField label="Country" value={countryCode} disabled autoComplete="off" />
          </Box>
          <div style={{ flex: 1 }}>
            <TextField
              label="Recipient WhatsApp"
              autoComplete="off"
              value={recipient}
              onChange={onRecipient}
              placeholder="Your own number for the test"
            />
          </div>
        </InlineStack>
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
          <Banner tone="success">
            <p>Delivered. Reply to that message on your phone to test inbound webhooks too.</p>
          </Banner>
        ) : null}
      </BlockStack>
    </Card>
  );
}

function ChoiceCard({
  selected,
  title,
  detail,
  onSelect,
}: {
  selected: boolean;
  title: string;
  detail: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      style={{
        all: "unset",
        cursor: "pointer",
        display: "block",
        minWidth: 280,
        padding: 16,
        borderRadius: 8,
        border: `1px solid var(--p-color-border${selected ? "-emphasis" : ""})`,
        borderWidth: selected ? 2 : 1,
        background: "var(--p-color-bg-surface)",
        boxSizing: "border-box",
      }}
    >
      <BlockStack gap="150" inlineAlign="start">
        <Text as="span" variant="bodyMd" fontWeight="semibold">
          {title}
        </Text>
        <Text as="span" tone="subdued" variant="bodySm">
          {detail}
        </Text>
      </BlockStack>
    </button>
  );
}
