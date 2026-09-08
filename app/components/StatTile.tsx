import { Box, InlineStack, BlockStack, Text, Link } from "@shopify/polaris";
import type { ReactNode } from "react";

type Tone = "default" | "success" | "warning" | "critical";

type StatTileProps = {
  label: string;
  value: string;
  tone?: Tone;
  href?: string;
  icon?: ReactNode;
  hint?: string;
};

const TONE_TO_TEXT: Record<Tone, "subdued" | "success" | "caution" | "critical"> = {
  default: "subdued",
  success: "success",
  warning: "caution",
  critical: "critical",
};

/**
 * A KPI tile. It fills the width of its container (a grid cell), so lay these
 * out with Polaris <InlineGrid> for equal, responsive columns — never a fixed
 * minWidth in an InlineStack, which overflows the narrow embedded iframe.
 */
export function StatTile({ label, value, tone = "default", href, icon, hint }: StatTileProps) {
  const inner = (
    <Box
      background="bg-surface"
      borderColor="border"
      borderWidth="025"
      borderRadius="300"
      padding="400"
      width="100%"
      minHeight="100%"
    >
      <BlockStack gap="150">
        <InlineStack gap="200" blockAlign="center" wrap={false}>
          {icon}
          <Text as="span" tone="subdued" variant="bodySm" truncate>
            {label}
          </Text>
        </InlineStack>
        <Text as="p" variant="headingLg" fontWeight="semibold">
          {value}
        </Text>
        {hint ? (
          <Text as="span" tone={TONE_TO_TEXT[tone]} variant="bodySm">
            {hint}
          </Text>
        ) : null}
      </BlockStack>
    </Box>
  );

  if (href) {
    return (
      <Link url={href} removeUnderline monochrome>
        {inner}
      </Link>
    );
  }
  return inner;
}
