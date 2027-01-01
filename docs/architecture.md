# Frontend architecture

For an overview, start with the [README](../README.md).

## One repo per side (locked)

- **`Herald`** (this repo) = **frontend only** — the React SPA source. No
  backend code lives here.
- **`herald backend laravel`** (separate repo) = **backend only** — the Laravel
  API and the embedded shell that serves this build.

The two never share a folder. This repo builds to a local `dist/`, and a copy
step drops that build into the backend's `public/frontend/` (see below). The
backend's embedded shell reads the build's manifest and injects the entry chunk.

## Stack

- **React 19** + **React Router 7** (`BrowserRouter`, client SPA, basename
  `/app`) + **TypeScript** + **Vite 8**.
- **Polaris web components** (`<s-page>`, `<s-section>`, …) and **App Bridge**
  are loaded from Shopify's CDN by the backend shell — *not* the `@shopify/polaris`
  React package. In JSX they are custom elements (typed in `app/types/shopify.d.ts`).
- App Bridge auto-injects the Shopify session token on same-origin `fetch`, which
  is why the SPA must be served from the backend's own origin, never a separate CDN.

## Layout

```
app/
  main.tsx              routes and mount (basename /app)
  lib/AppRouter.tsx     BrowserRouter plus the URL reconciler for the embedded iframe
  lib/api.ts            fetch wrapper for /api/herald/* with typed errors
  lib/endpoints/        one typed module per backend resource
  lib/hooks/            shared read hooks (shop, segments, connection, setup)
  layout/AppLayout.tsx  sidebar nav (<ui-nav-menu>) and the page outlet
  components/           shared UI, error and route boundaries
  pages/                one file per page, with a folder for its parts
  types/shopify.d.ts    JSX types for <s-*> and <ui-*> custom elements
public/__harness.html   local preview with mock data
scripts/copy-build.mjs  copies dist to the backend's public/frontend
vite.config.ts          base /frontend/, manifest.json, entry app/main.tsx
```
