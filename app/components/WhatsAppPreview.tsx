import { Box, BlockStack, InlineStack, Text } from "@shopify/polaris";

export type PreviewMessage = {
  from: "customer" | "business";
  text: string;
  time?: string;
  template?: boolean;
};

type WhatsAppPreviewProps = {
  header?: string;
  messages: PreviewMessage[];
};

/**
 * Renders a WhatsApp-style chat mock inside its own bordered box. Used from
 * Chatbot, Automation Builder, and Templates as the "what customers see"
 * preview, following Kourify's "preview inside the same card" convention.
 * No colored backgrounds — bubbles are outlined, distinguished by side only.
 */
export function WhatsAppPreview({ header, messages }: WhatsAppPreviewProps) {
  return (
    <Box
      background="bg-surface"
      borderColor="border"
      borderWidth="025"
      borderRadius="300"
      padding="400"
    >
      <BlockStack gap="300">
        {header ? (
          <Text as="span" tone="subdued" variant="bodySm">
            {header}
          </Text>
        ) : null}
        <BlockStack gap="200">
          {messages.map((m, i) => (
            <InlineStack key={i} align={m.from === "business" ? "end" : "start"}>
              <Box
                background="bg-surface"
                borderColor="border"
                borderWidth="025"
                borderRadius="200"
                padding="300"
                maxWidth="80%"
              >
                <BlockStack gap="100">
                  <Text as="p" variant="bodyMd">
                    {m.text}
                  </Text>
                  <InlineStack gap="150">
                    {m.template ? (
                      <Text as="span" tone="subdued" variant="bodySm">
                        template
                      </Text>
                    ) : null}
                    {m.time ? (
                      <Text as="span" tone="subdued" variant="bodySm">
                        {m.time}
                      </Text>
                    ) : null}
                  </InlineStack>
                </BlockStack>
              </Box>
            </InlineStack>
          ))}
        </BlockStack>
      </BlockStack>
    </Box>
  );
}
