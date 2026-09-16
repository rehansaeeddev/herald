import { useEffect, useMemo, useState } from "react";

/** Page-size options offered to the merchant. */
export const PAGE_SIZE_OPTIONS = [
  { label: "10 per page", value: "10" },
  { label: "25 per page", value: "25" },
  { label: "50 per page", value: "50" },
  { label: "100 per page", value: "100" },
];

/**
 * Client-side pagination for a list. Fine for the row counts these tables hold;
 * a large multi-tenant list would move to server-side paging later.
 *
 * `resetKey` — change it (e.g. active tab or search string) to jump back to
 * page 1 when the underlying filter changes.
 */
export function usePagination<T>(items: T[], initialSize = 10, resetKey?: unknown) {
  const [pageSize, setPageSizeRaw] = useState(initialSize);
  const [page, setPage] = useState(0);

  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));

  // Snap back to page 1 whenever the filter context changes.
  useEffect(() => {
    setPage(0);
  }, [resetKey]);

  // Never leave the current page out of range (e.g. after items shrink).
  useEffect(() => {
    if (page > pageCount - 1) setPage(0);
  }, [page, pageCount]);

  const start = page * pageSize;
  const pageItems = useMemo(
    () => items.slice(start, start + pageSize),
    [items, start, pageSize],
  );

  const label =
    items.length === 0
      ? "No results"
      : `${start + 1}–${Math.min(start + pageSize, items.length)} of ${items.length}`;

  return {
    pageItems,
    pageSize,
    setPageSize: (v: number) => {
      setPageSizeRaw(v);
      setPage(0);
    },
    hasPrevious: page > 0,
    hasNext: page < pageCount - 1,
    onPrevious: () => setPage((p) => Math.max(0, p - 1)),
    onNext: () => setPage((p) => Math.min(pageCount - 1, p + 1)),
    label,
  };
}
