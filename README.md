# Herald frontend (React SPA)

The **frontend** for **Herald**, a Shopify embedded app for WhatsApp
(inbox, carts & orders, automations, campaigns). This is a client-rendered
single-page app; all data comes from the Laravel backend's `/api/herald/*`.

## Look at it

Two ways to see the frontend. All commands run from the **`Herald fullstack`**
folder that holds both repos.

### Quick — local harness (no admin, no tunnel)

Renders a page with **mock data** so you see layout and components without the
Shopify admin. It stubs App Bridge and mocks the `/api/herald/*` API, so it does
**not** show the admin sidebar nav, real shop data, or the session-token'd API —
use the admin route for those.

```bash
cd Herald && npm run build && cd "../herald backend laravel" && php artisan serve --port=8000
```

Then open, changing the hash to pick the page:

```
http://localhost:8000/frontend/__harness.html#/            (Dashboard)
http://localhost:8000/frontend/__harness.html#/inbox
http://localhost:8000/frontend/__harness.html#/connection
http://localhost:8000/frontend/__harness.html#/templates
http://localhost:8000/frontend/__harness.html#/segments
http://localhost:8000/frontend/__harness.html#/activity
```

### Real — Shopify admin (the actual embedded app)

The full thing: App Bridge, the sidebar nav, real shop data, session tokens.

```bash
cd Herald && npm run build && cd "../herald backend laravel" && php artisan serve --port=8000
```

In a second terminal, start the tunnel (its domain is already `APP_URL` in the
backend `.env` and `application_url` in `shopify.app.toml`, so no reconfig):

```bash
ngrok http 8000 --url=https://liquid-salad-idealness.ngrok-free.dev
```

Then open the app in the admin (store `oveelab`):

```
https://admin.shopify.com/store/oveelab/apps/5fe819b2ab5d72c8133e106bfb079c57
```

### Watch mode (iterate on the UI)

Rebuilds into the backend's `public/frontend` on every change — refresh the admin
tab (or the harness) to see it. Leave Laravel running from above.

```bash
cd Herald && npm run dev:serve
```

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

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request:

- **`npm run typecheck`** — `tsc --noEmit`.
- **`npm run test`** — the Vitest unit suite.
- **`npm run build`** — a production `vite build`, so a broken bundle fails the
  pipeline rather than only failing at deploy time.

Keep it green before merging.
