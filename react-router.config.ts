import type { Config } from "@react-router/dev/config";

export default {
  // Server-side render, then hydrate on the client — the embedded app relies on
  // loaders running on the server (Shopify auth / token exchange).
  ssr: true,
} satisfies Config;
