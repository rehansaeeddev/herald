/**
 * Toasts via App Bridge (`shopify.toast.show`), loaded by the embedded shell.
 * A no-op outside Shopify admin (e.g. the dev harness), so callers never guard.
 */
type ShopifyToast = { show?: (message: string, options?: { isError?: boolean; duration?: number }) => void };

export function showToast(message: string, options: { isError?: boolean } = {}): void {
    try {
        const shopify = (window as unknown as { shopify?: { toast?: ShopifyToast } }).shopify;
        shopify?.toast?.show?.(message, { isError: options.isError });
    } catch {
        // No App Bridge present — toasts are a no-op there.
    }
}

export const toastSuccess = (message: string): void => showToast(message);
export const toastError = (message: string): void => showToast(message, { isError: true });
