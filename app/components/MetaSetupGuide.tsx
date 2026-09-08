import {
  BlockStack,
  Box,
  Button,
  Collapsible,
  InlineStack,
  Link,
  List,
  Text,
} from "@shopify/polaris";
import { useState } from "react";

type Step = {
  title: string;
  body: React.ReactNode;
};

const STEPS: Step[] = [
  {
    title: "1. Create a Meta app",
    body: (
      <BlockStack gap="150">
        <Text as="p" variant="bodyMd">
          Go to{" "}
          <Link url="https://developers.facebook.com/apps" target="_blank">
            developers.facebook.com/apps
          </Link>{" "}
          → <b>Create app</b> → use case <b>Other</b> → type <b>Business</b>. Attach it
          to your Business portfolio and finish creating it.
        </Text>
      </BlockStack>
    ),
  },
  {
    title: "2. Add the WhatsApp product",
    body: (
      <Text as="p" variant="bodyMd">
        On the app dashboard, find <b>WhatsApp</b> in the product list → <b>Set up</b>.
        Meta provisions a free test number so you can try things immediately.
      </Text>
    ),
  },
  {
    title: "3. Register your business number",
    body: (
      <Text as="p" variant="bodyMd">
        WhatsApp → <b>API Setup</b> → <b>Add phone number</b>. Use a number that has{" "}
        <b>no active WhatsApp</b> on it (delete WhatsApp from that number first if it
        does). Verify by SMS or voice call. After it verifies, copy the{" "}
        <b>Phone number ID</b> and <b>WhatsApp Business Account ID</b> shown on that
        screen.
      </Text>
    ),
  },
  {
    title: "4. Generate a permanent token",
    body: (
      <BlockStack gap="150">
        <Text as="p" variant="bodyMd">
          The temporary token on the API Setup page expires in 24 hours — don't use it.
          Instead go to{" "}
          <Link url="https://business.facebook.com/settings/system-users" target="_blank">
            Business settings → System users
          </Link>
          :
        </Text>
        <List type="bullet">
          <List.Item>Add a system user (role: Admin).</List.Item>
          <List.Item>Assign your WhatsApp account to it with full control.</List.Item>
          <List.Item>
            Generate a token → expiration <b>Never</b> → check{" "}
            <code>whatsapp_business_messaging</code> and{" "}
            <code>whatsapp_business_management</code>.
          </List.Item>
          <List.Item>Copy it immediately — Meta shows it only once.</List.Item>
        </List>
      </BlockStack>
    ),
  },
  {
    title: "5. Connect the webhook",
    body: (
      <Text as="p" variant="bodyMd">
        In your Meta app → WhatsApp → <b>Configuration</b> → Webhook → <b>Edit</b>. Paste
        the <b>Callback URL</b> and <b>Verify token</b> that Herald shows on the Settings
        page, then subscribe to the <code>messages</code> field. This is what delivers
        incoming customer messages to your Inbox.
      </Text>
    ),
  },
];

/**
 * Collapsible, numbered walkthrough that teaches a merchant how to obtain the
 * three credentials Herald's manual connect flow needs. Embedded directly in
 * the Setup Wizard so non-technical merchants don't need a human to get through
 * Meta's console.
 */
export function MetaSetupGuide() {
  const [open, setOpen] = useState(false);

  return (
    <Box
      background="bg-surface"
      borderColor="border"
      borderWidth="025"
      borderRadius="300"
      padding="400"
    >
      <BlockStack gap="300">
        <InlineStack align="space-between" blockAlign="center">
          <BlockStack gap="050">
            <Text as="span" variant="bodyMd" fontWeight="semibold">
              First time? How to get these 3 values
            </Text>
            <Text as="span" tone="subdued" variant="bodySm">
              A 5-step walkthrough of Meta's console — about 10 minutes.
            </Text>
          </BlockStack>
          <Button
            variant="tertiary"
            ariaExpanded={open}
            ariaControls="meta-setup-steps"
            onClick={() => setOpen((o) => !o)}
            disclosure={open ? "up" : "down"}
          >
            {open ? "Hide guide" : "Show guide"}
          </Button>
        </InlineStack>

        <Collapsible
          id="meta-setup-steps"
          open={open}
          transition={{ duration: "200ms", timingFunction: "ease-in-out" }}
        >
          <BlockStack gap="300">
            {STEPS.map((s) => (
              <Box
                key={s.title}
                background="bg-surface"
                borderColor="border"
                borderWidth="025"
                borderRadius="200"
                padding="300"
              >
                <BlockStack gap="150">
                  <Text as="h3" variant="bodyMd" fontWeight="semibold">
                    {s.title}
                  </Text>
                  {s.body}
                </BlockStack>
              </Box>
            ))}
            <Text as="span" tone="subdued" variant="bodySm">
              Stuck on a step? Every value you copy here is validated the moment you paste
              it below — a red field means Meta rejected it.
            </Text>
          </BlockStack>
        </Collapsible>
      </BlockStack>
    </Box>
  );
}
