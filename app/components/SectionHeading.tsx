import { BlockStack, InlineStack, Text } from "@shopify/polaris";
import type { ReactNode } from "react";

type SectionHeadingProps = {
  title: string;
  subtitle?: string;
  action?: ReactNode;
};

/**
 * Standard heading placed at the top of every Card body: title on the left,
 * optional subtitle below, optional action button on the right. Enforces the
 * "card heading is headingSm" rule from the Herald typography guide.
 */
export function SectionHeading({ title, subtitle, action }: SectionHeadingProps) {
  return (
    <InlineStack align="space-between" blockAlign="start" gap="400">
      <BlockStack gap="050">
        <Text as="h2" variant="headingSm" fontWeight="semibold">
          {title}
        </Text>
        {subtitle ? (
          <Text as="p" tone="subdued" variant="bodySm">
            {subtitle}
          </Text>
        ) : null}
      </BlockStack>
      {action ? <div>{action}</div> : null}
    </InlineStack>
  );
}
