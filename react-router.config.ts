import type { Config } from "@react-router/dev/config";

/**
 * React Router 7 blocks cross-origin action submissions as a CSRF defense. In an
 * embedded Shopify app the page runs in an iframe (its own app URL) while the
 * request is proxied by the CLI, so the `origin` header and `request.url` origin
 * differ and every UI-route action (Inbox send, template create/delete, …) 400s.
 *
 * Allow the Shopify admin origins plus this app's own host. This is safe: every
 * action also calls `authenticate.admin`, which validates a Shopify session
 * token (bearer, not a cookie) and is itself CSRF-resistant.
 */
function appHost(): string | null {
  const raw = process.env.SHOPIFY_APP_URL || process.env.HOST;
  try {
    return raw ? new URL(raw).host : null;
  } catch {
    return null;
  }
}

const host = appHost();

export default {
  // Server-side render, then hydrate on the client — the embedded app relies on
  // loaders running on the server (Shopify auth / token exchange).
  ssr: true,
  allowedActionOrigins: [
    "admin.shopify.com",
    "*.myshopify.com",
    "*.shopify.com",
    ...(host ? [host] : []),
  ],
} satisfies Config;
