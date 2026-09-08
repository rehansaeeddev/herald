import { useAppBridge } from "@shopify/app-bridge-react";
import { useCallback } from "react";

/**
 * Thin wrapper around App Bridge's toast so pages don't have to remember the
 * shopify.toast.show({ ... }) shape. Herald uses this everywhere a save
 * succeeds, a button "fires" a stub action, or a copy-to-clipboard runs.
 */
export function useAppToast() {
  const shopify = useAppBridge();

  const success = useCallback(
    (message: string) => {
      shopify.toast.show(message);
    },
    [shopify],
  );

  const error = useCallback(
    (message: string) => {
      shopify.toast.show(message, { isError: true });
    },
    [shopify],
  );

  return { success, error };
}
