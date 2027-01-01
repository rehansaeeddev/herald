# Development guide

Detailed notes for working on the Herald frontend. For an overview, start with the
[README](../README.md).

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

In a second terminal, start a tunnel. Use the same domain for `APP_URL` in the
backend `.env` and for the URLs in your `shopify.app.toml`:

```bash
ngrok http 8000 --url=https://YOUR-NGROK-DOMAIN
```

Then open the app in the admin (replace the store name and client ID with yours):

```
https://admin.shopify.com/store/your-dev-store/apps/YOUR-CLIENT-ID
```

### Watch mode (iterate on the UI)

Rebuilds into the backend's `public/frontend` on every change — refresh the admin
tab (or the harness) to see it. Leave Laravel running from above.

```bash
cd Herald && npm run dev:serve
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

Herald started as a Node/Remix app. The last Node/Remix commit is tagged **`port-base-f77cff6`**.
The original Remix source (routes, loaders, custom components, CSS) is preserved
in history at that tag — read an original with, e.g.:

```bash
git show port-base-f77cff6:app/routes/app.connection.tsx
```

Pages were **converted, not redrawn** — same layout, columns, filters, forms, and
wording. Remix loaders/actions became `fetch` calls, Polaris React components
became the matching web components, and custom components, CSS and pure logic were
reused.

## Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request:

- **`npm run typecheck`** — `tsc --noEmit`.
- **`npm run test`** — the Vitest unit suite.
- **`npm run build`** — a production `vite build`, so a broken bundle fails the
  pipeline rather than only failing at deploy time.

Keep it green before merging.
