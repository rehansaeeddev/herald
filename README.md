# Herald (frontend)

Herald is a Shopify app that lets a store talk to its customers on WhatsApp. Merchants can answer chats, recover abandoned carts, confirm cash-on-delivery orders and send campaigns without leaving the Shopify admin. This repo is the React frontend, and the Laravel API is in [Herald-Backend](https://github.com/rehansaeeddev/Herald-Backend).

## Status: paused

Development is paused. Herald was **not launched on the Shopify App Store**.

**Finished**

- All main pages, connected to the real backend API
- Shopify sign-in with session tokens, and the app running inside the Shopify admin
- Inbox, contacts, segments, templates, campaigns, automations, carts and orders, and analytics
- AI reply suggestions and automatic replies while the team is away
- Type checks, unit tests and a production build in CI

**Not finished**

- **WhatsApp signup:** there is a known unfinished fix. The signup button uses Meta's Graph API v23.0, while the backend uses v26.0. The two still need to be aligned.
- **Billing:** the page and backend flow exist, but no plans or prices are set, and plan limits are not enforced.
- **Launch work:** Shopify approval for protected customer data, production hosting, final deployment and App Store submission.
- **Not built:** a dedicated AI chatbot page, creating template headers, linking revenue to campaigns, exporting all contacts, and browser end-to-end tests.

The full roadmap is in the backend's [TASKS.md](https://github.com/rehansaeeddev/Herald-Backend/blob/main/TASKS.md).

## Features

- **Inbox:** read and answer WhatsApp chats, send media and templates, and see when the 24-hour reply window is closed.
- **AI help in the inbox:** suggest a reply, pause the AI for one chat, and filter chats that need a person.
- **Contacts and segments:** search contacts, import a CSV, manage consent, and group customers by orders, spend or tag.
- **Templates:** create, edit, submit and test WhatsApp message templates with a phone preview.
- **Campaigns:** send now or schedule, with variables filled in for each contact.
- **Automations:** send messages after an abandoned cart, a new order or a fulfilled order.
- **Carts and orders:** send cart recovery messages and cash-on-delivery confirmations.
- **Dashboard, activity log and analytics:** message, cart recovery and system health data from the store's own records.
- **Setup guide and settings:** connect WhatsApp, and set quiet hours, consent rules and the AI assistant.

## Tech stack

- React 19, TypeScript and React Router 7
- TanStack Query for data loading and caching
- Vite 8 for builds, Vitest and Testing Library for tests
- Shopify Polaris web components and App Bridge

## How the two repos work together

| Repo | Job |
|---|---|
| **herald** (this one) | The user interface |
| **[Herald-Backend](https://github.com/rehansaeeddev/Herald-Backend)** | The API, database, webhooks, message sending and AI |

1. `npm run build` builds this app and copies it into the backend's `public/frontend` folder.
2. Laravel serves that build inside the Shopify admin.
3. The app calls the backend at `/api/herald/*` and `/api/ai/*`. Shopify App Bridge adds a session token to each request.

Both parts must come from the same web address, because App Bridge only adds the token to same-origin requests.

## How to run it

You need Node 22.22.2 or newer, PHP 8.3 or newer, and Composer.

Clone both repos into one folder. The folder names matter, because the build is copied to `../herald backend laravel`:

```bash
git clone https://github.com/rehansaeeddev/herald.git Herald
git clone https://github.com/rehansaeeddev/Herald-Backend.git "herald backend laravel"
```

Set up the backend with the steps in [its README](https://github.com/rehansaeeddev/Herald-Backend#how-to-run-it). Then build the frontend:

```bash
cd Herald
npm install
npm run build
```

**Quick preview with sample data.** This needs no Shopify account:

```bash
cd "../herald backend laravel"
php artisan serve --port=8000
```

Open `http://localhost:8000/frontend/__harness.html#/inbox`. Change `inbox` to another page name, such as `templates` or `campaigns`.

**Inside the Shopify admin.** Copy `shopify.app.toml.example` to `shopify.app.toml` and add your own client ID and tunnel address. Then follow the [development guide](docs/development.md).

### Checks

```bash
npm run typecheck
npm run test
npm run build
```

## More documentation

- [Development guide](docs/development.md): local preview, Shopify admin setup, watch mode and the move from Remix
- [Architecture](docs/architecture.md): repo rules, stack details and folder layout
- [Responsive design](docs/designs/responsive.md)
- [Polaris component mapping](docs/polaris-mapping.md)
