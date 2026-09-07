import type { LoaderFunctionArgs } from "@remix-run/node";
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  InlineStack,
  Layout,
  Page,
  ProgressBar,
  Text,
  TextField,
} from "@shopify/polaris";
import { useState } from "react";

import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

type StepState = "done" | "current" | "todo";
const STEPS: { n: number; title: string; sub: string; state: StepState }[] = [
  { n: 1, title: "Install",           sub: "Shopify connected",         state: "done"    },
  { n: 2, title: "Business profile",  sub: "Language, tone, hours",     state: "done"    },
  { n: 3, title: "Connect WhatsApp",  sub: "Paste your Meta credentials", state: "current" },
  { n: 4, title: "Pick a template",   sub: "Start with order confirmations", state: "todo" },
  { n: 5, title: "Send a test",       sub: "To your own phone",         state: "todo"    },
];

export default function WizardRoute() {
  const [phoneNumberId, setPhoneNumberId] = useState("");
  const [wabaId, setWabaId] = useState("");
  const [token, setToken] = useState("");

  const stepBadge = (s: StepState, n: number) =>
    s === "done"    ? <Badge tone="success">✓</Badge> :
    s === "current" ? <Badge tone="info">{`${n}`}</Badge> :
                      <Badge>{`${n}`}</Badge>;

  const doneCount = STEPS.filter((s) => s.state === "done").length;
  const progress = (doneCount / STEPS.length) * 100;

  return (
    <Page
      title="Welcome to Herald"
      subtitle="Let's send your first WhatsApp message. It takes about 5 minutes."
      backAction={{ url: "/app" }}
    >
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="300">
              <InlineStack align="space-between" blockAlign="center">
                <Text as="h2" variant="headingMd">Step {doneCount + 1} of {STEPS.length}</Text>
                <Text as="span" tone="subdued" variant="bodySm">
                  {doneCount} done · {STEPS.length - doneCount} to go
                </Text>
              </InlineStack>
              <ProgressBar progress={progress} size="small" tone="success" />
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section variant="oneThird">
          <Card>
            <BlockStack gap="300">
              {STEPS.map((s) => (
                <InlineStack key={s.n} gap="300" blockAlign="start" wrap={false}>
                  {stepBadge(s.state, s.n)}
                  <BlockStack gap="050">
                    <Text as="span" fontWeight={s.state === "current" ? "semibold" : "regular"}>
                      {s.title}
                    </Text>
                    <Text as="span" tone="subdued" variant="bodySm">{s.sub}</Text>
                  </BlockStack>
                </InlineStack>
              ))}
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <BlockStack gap="200">
                <Text as="h2" variant="headingLg">Paste your Meta WhatsApp credentials</Text>
                <Text as="p" tone="subdued">
                  Herald never brokers your WhatsApp account — you own the Meta app. We just use
                  these three values to send and receive on your behalf. Tokens are encrypted at rest.
                </Text>
              </BlockStack>

              <Banner tone="info">
                <p>
                  Don't have a Meta test number yet?{" "}
                  <a href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started" target="_blank" rel="noreferrer">
                    Follow Meta's 3-minute setup guide →
                  </a>
                </p>
              </Banner>

              <Box maxWidth="360px">
                <BlockStack gap="400">
                  <TextField
                    label="Phone Number ID"
                    value={phoneNumberId}
                    onChange={setPhoneNumberId}
                    autoComplete="off"
                    placeholder="e.g. 109247017714"
                    helpText="Meta Business → WhatsApp → Phone numbers → 'Phone number ID'"
                  />
                  <TextField
                    label="WhatsApp Business Account ID (WABA)"
                    value={wabaId}
                    onChange={setWabaId}
                    autoComplete="off"
                    placeholder="e.g. 118820943210985"
                  />
                  <TextField
                    label="Permanent access token"
                    value={token}
                    onChange={setToken}
                    autoComplete="off"
                    type="password"
                    placeholder="EAAJ… (never share this)"
                    helpText="Create one under System Users. Encrypted with AES-256-GCM before writing."
                  />
                </BlockStack>
              </Box>

              <Box background="bg-surface-secondary" padding="300" borderRadius="200">
                <InlineStack gap="200" blockAlign="center">
                  <Badge tone="success">✓</Badge>
                  <BlockStack gap="050">
                    <Text as="span" fontWeight="semibold">Not tested yet</Text>
                    <Text as="span" tone="subdued" variant="bodySm">
                      When you save, we'll call GET /whatsapp_business_profile and show the result.
                    </Text>
                  </BlockStack>
                </InlineStack>
              </Box>

              <InlineStack gap="200" align="end">
                <Button variant="tertiary">Skip for now</Button>
                <Button>Test connection</Button>
                <Button variant="primary">Save & continue →</Button>
              </InlineStack>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
