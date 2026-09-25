# Responsive design

How Herald's UI adapts across widths. Desktop is the merchant's designed layout
and is **never changed** by the responsive work.

## Breakpoints (one source: `app/lib/responsive.ts`)

| Bucket   | Width        | Layout |
|----------|--------------|--------|
| mobile   | ≤ 767px      | phone — Shopify mobile app, App Store review |
| tablet   | 768–1023px   | tablet / split view |
| desktop  | ≥ 1024px     | the designed layout — unchanged (the ≥1280 guarantee sits inside this) |

`MOBILE_MAX = 767`, `TABLET_MAX = 1023`. Hooks: `useIsMobile` / `useIsTablet` /
`useBelowDesktop` / `useBreakpoint`. Shared CSS lives in `app/index.css`, gated
to ≤767 / ≤1023 so desktop is byte-for-byte unchanged.

At every width: no horizontal page scroll, nothing clipped or overlapping, no
text squeezed to one character per line.

## List tables → mobile cards (≤767px)

The desktop `<table>` (≥768px) is left exactly as-is. At ≤767px each record
renders as a tappable stacked card (`app/components/MobileCard.tsx`): a **primary
line**, up to **2 secondary lines**, an optional **leading** control (bulk
checkbox) and an optional **trailing / action**. Everything else the desktop
table shows is **dropped** on mobile, not shrunk. No card + scroll-wrapper on the
same table.

Per-table field choice:

| Page | Primary | Secondary 1 | Secondary 2 | Leading | Action (tap / trailing) |
|------|---------|-------------|-------------|---------|--------------------------|
| **Contacts** | name (+ tags) | phone · consent badge | orders · total spent | select checkbox | tap → contact detail |
| **Campaigns** | campaign name | status badge | updated (relative) | — | tap → campaign detail |
| **Templates** | template name | status badge · category | language · used-in count | select checkbox | tap → template editor |
| **Carts · Abandoned** | customer | phone · cart value | abandoned (relative) | — | Recover button (trailing) |
| **Carts · Orders** | customer | order # · value | payment/COD status · fulfillment | — | COD confirm button (COD tab only) |
| **Automations** | automation name | status badge | sent · delivered · read | — | tap → builder |
| **Segments** | segment name | criteria | members count | — | Delete button (trailing) |

Dropped-on-mobile examples: Contacts *Country*; Templates *language column stays
but category collapses into secondary*; Automations *per-metric columns collapse
to one compact "sent · delivered · read" line*.

Bulk selection, search, filters and "Load more" keep working in the card layout
(see §filters and §toolbars). "Load more" is a full-width, 44px-tall button on
mobile.

## Toolbars & filters (Group 3)

List-page filter rows — status tabs, a search + sort row, the bulk-action bar —
used to be `s-stack direction="inline"` rows with no wrap, so they overflowed
horizontally on phones. They now use the shared `app/components/Toolbar.tsx`: a
flex row that **wraps** onto more lines when narrow, with **no breakpoint**. Give
one child `flex: 1 1 240px` (the search field) and it takes the full first line on
a phone, pushing sort/buttons to wrap below, while still sharing the row inline on
a wide screen. Applied to Contacts and Templates; Campaigns / Automations / Carts
already wrapped their filter rows.

## Modals (Group 4)

The shared `app/components/Modal.tsx` (native `<dialog>`) is a **centred card on
tablet/desktop** but **full-bleed on phones** (`100vw × 100dvh`, no radius) — a
520–760px card clamped to `92vw` was an awkward centred sliver. It's a flex
column: a **pinned header** and a **scrollable body** inside a bounded height
(`85vh` desktop / `100dvh` mobile), so long forms scroll cleanly instead of
clipping or growing the whole dialog. All modals inherit this; no caller changes.
*Optional follow-up:* a dedicated sticky-footer slot for the action buttons (they
currently sit at the end of the scrollable body).

## Per-page pass (Group 5)

Fixes for concrete narrow-width breakage beyond the list pages:

- **Inbox** collapses its 3-pane shell to one pane on phones (list, or the open
  thread with a back link). On **tablet** the fixed list (340) + context (320)
  panes would crush the thread to ~100px, so the **context pane is dropped on
  tablet** — still reachable via "View profile" in the thread header.
- **Two-column `s-grid`s stack to one column on phones**: the connect-options
  cards (Connection) and the Category/Language selects (TemplateEditor +
  `TemplateCoreFields`).
- **Template editor button rows** use `Toolbar` so the label + text/value inputs
  + remove button wrap instead of overflowing.
- The remaining pages (Dashboard, Analytics, Billing, Activity, Wizard,
  CampaignDetail) rely on Polaris `s-page` / `s-section` / auto-fit metric grids,
  which reflow on their own; no fixed-width breakage was found.

## Verification (Group 6 — deferred)

A Playwright responsive smoke suite (375 / 768 / 1280) was **deferred** to keep
the pre-launch scope lean and avoid adding a browser-based CI job. Until then,
responsive changes are verified by hand plus the Vitest unit suite. Re-open this
as its own group when the e2e toolchain is warranted.

## Patterns

- **Prefer CSS/media queries and Polaris primitives** (`s-stack` wrap, `s-grid`,
  `s-box` spacing tokens) over custom JS width checks, to avoid load-time jank.
- **No new hardcoded pixel widths.**
- **Touch targets ≥ 44×44px**; anything hover-only gets a tap-reachable path.
- **16px inputs on phones** (iOS focus-zoom) — handled globally in `index.css`.
