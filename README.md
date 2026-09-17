# Herald frontend (React SPA)

The **frontend** for **Herald**, a Shopify embedded app for WhatsApp
(inbox, carts & orders, automations, campaigns). This is a client-rendered
single-page app; all data comes from the Laravel backend's `/api/herald/*`.

## One repo per side (locked)

- **`Herald`** (this repo) = **frontend only** — the React SPA source. No
  backend code lives here.
- **`herald backend laravel`** (separate repo) = **backend only** — the Laravel
  API and the embedded shell that serves this build.

The two never share a folder. This repo builds to a local `dist/`, and a copy
step drops that build into the backend's `public/frontend/` (see below). The
backend's embedded shell reads the build's manifest and injects the entry chunk.

## Stack

- **React 19** + **React Router 7** (`createBrowserRouter`, client SPA, basename
  `/app`) + **TypeScript** + **Vite 8**.
- **Polaris web components** (`<s-page>`, `<s-section>`, …) and **App Bridge**
  are loaded from Shopify's CDN by the backend shell — *not* the `@shopify/polaris`
  React package. In JSX they are custom elements (typed in `app/types/shopify.d.ts`).
- App Bridge auto-injects the Shopify session token on same-origin `fetch`, which
  is why the SPA must be served from the backend's own origin, never a separate CDN.

## Layout

```
app/
  main.tsx            createBrowserRouter (basename /app) + mount
  index.css           minimal reset
  layout/AppLayout.tsx  <ui-nav-menu> + <Outlet/>; intercepts plain nav clicks
  components/ErrorBoundary.tsx
  pages/*.tsx         one per route (currently stubs, ported one at a time)
  types/shopify.d.ts  JSX types for <s-*> / <ui-*> custom elements
scripts/copy-build.mjs  copies dist → backend public/frontend + build-info.json
vite.config.ts        base /frontend/, manifest.json, entry app/main.tsx
```

## Build & local dev

```bash
npm install
npm run build        # build dist/ and copy it into the backend's public/frontend
npm run dev:serve    # vite build --watch: rebuild + recopy on every change
```

- **`build`** writes `dist/` (with `manifest.json`) and, via a Vite `closeBundle`
  plugin, copies it into the backend and writes `build-info.json` (the frontend
  git short SHA — the backend stamps it into the shell as a meta tag).
- The copy destination is `$HERALD_BACKEND_PUBLIC`, else the sibling
  `../herald backend laravel/public/frontend`. Set the env var if your backend
  lives elsewhere.
- `dist/` is gitignored — it is build output, never committed.

To see the app, run the backend (`php artisan serve`) and open it inside Shopify
admin. App Bridge redirects out of any non-admin top-level window, so the shell
only renders fully inside a real embedded context.

## Porting from the Node/Remix app

This branch is based on the last Node/Remix commit, tagged **`port-base-f77cff6`**.
The original Remix source (routes, loaders, custom components, CSS) is preserved
in history at that tag — read an original with, e.g.:

```bash
git show port-base-f77cff6:app/routes/app.connection.tsx
```

Pages are **converted, not redrawn** — same layout, columns, filters, forms, and
wording. Remix loaders/actions become `fetch` calls; Polaris React components
become the matching web components; custom components, CSS, and pure logic are
reused as-is.

**Port order:** Connection → Inbox → Dashboard → Templates → Segments → Contacts
→ Campaigns → Automations (+ builder) → Templates editor. **Carts & orders** and
**Settings** are last (both need new backend endpoints).
