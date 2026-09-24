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

## Patterns

- **Prefer CSS/media queries and Polaris primitives** (`s-stack` wrap, `s-grid`,
  `s-box` spacing tokens) over custom JS width checks, to avoid load-time jank.
- **No new hardcoded pixel widths.**
- **Touch targets ≥ 44×44px**; anything hover-only gets a tap-reachable path.
- **16px inputs on phones** (iOS focus-zoom) — handled globally in `index.css`.
