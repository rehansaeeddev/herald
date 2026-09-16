import { Box, InlineStack, Pagination, Select, Text } from "@shopify/polaris";

import { PAGE_SIZE_OPTIONS } from "../hooks/usePagination";

/**
 * Footer bar for a list table: a rows-per-page selector on the left, the current
 * range + prev/next on the right. Renders nothing when there's only one page and
 * the default size (keeps small lists uncluttered).
 */
export function TablePagination({
  pageSize,
  onPageSize,
  hasPrevious,
  hasNext,
  onPrevious,
  onNext,
  label,
  total,
}: {
  pageSize: number;
  onPageSize: (size: number) => void;
  hasPrevious: boolean;
  hasNext: boolean;
  onPrevious: () => void;
  onNext: () => void;
  label: string;
  total: number;
}) {
  // Hide entirely for a short list on the default page size — nothing to page.
  if (total <= 10 && pageSize === 10) return null;

  return (
    <Box padding="300" borderBlockStartWidth="025" borderColor="border">
      <InlineStack align="space-between" blockAlign="center" gap="300">
        <Select
          label="Rows per page"
          labelHidden
          options={PAGE_SIZE_OPTIONS}
          value={String(pageSize)}
          onChange={(v) => onPageSize(Number(v))}
        />
        <InlineStack gap="300" blockAlign="center">
          <Text as="span" tone="subdued" variant="bodySm">{label}</Text>
          <Pagination
            hasPrevious={hasPrevious}
            onPrevious={onPrevious}
            hasNext={hasNext}
            onNext={onNext}
          />
        </InlineStack>
      </InlineStack>
    </Box>
  );
}
