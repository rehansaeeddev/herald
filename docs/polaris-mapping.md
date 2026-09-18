# Polaris React → Polaris web components mapping

How we convert the old Remix app's Polaris **React** components (`@shopify/polaris`)
to Polaris **web components** (`<s-*>`, loaded from Shopify's CDN by the backend
shell) during the page port. Built from the Connection port; extend it as later
pages surface new components. Item 39 ("swap Polaris React for web components")
is a read of this file, not fresh research.

Verify anything new against the live registry — the harness has `polaris.js`
loaded, so `customElements.get('s-foo')?.observedAttributes` and an element's
`shadowRoot` slot names are the ground truth.

## Component table

| Polaris React | Web component | Notes |
|---|---|---|
| `Page` | `s-page` | `heading` only. Back action → `<s-link slot="breadcrumb-actions">`. **No subtitle** (see deviations). |
| `Card` | `s-section` | Renders as a card. `heading`, `padding`. |
| `BlockStack` | `s-stack direction="block"` | `gap`, `justifyContent`, `alignItems` (keywords, see spacing). |
| `InlineStack` | `s-stack direction="inline"` | same |
| `InlineGrid` | `s-grid` | `gridTemplateColumns="1fr 1fr"`, `gap`. |
| `Box` | `s-box` | `padding`, `border`, `borderRadius`, `background` — all keyword values (see spacing). |
| `Badge` | `s-badge` | `tone`, `icon`. No `progress` (see badge note). |
| `Banner` | `s-banner` | `tone`, `heading`, `dismissible`. |
| `Button` | `s-button` | `variant`, `tone`, `href`, `disabled`, `loading`, `onClick`. |
| `Divider` | `s-divider` | `direction`. |
| `Icon source={FooIcon}` | `s-icon type="foo"` | Icon names are **kebab-case** (`InfoIcon` → `type="info"`). |
| `Link` | `s-link` | `href`, `tone`. |
| `List` / `List.Item` | `s-unordered-list` / `s-list-item` | (ordered → `s-ordered-list`). |
| `Modal` | `s-modal` | opened via the command API + camelCase action slots (see modal note). |
| `Text variant/fontWeight/tone` | `s-text` / `s-heading` / `s-paragraph` | see typography. |
| `TextField` | `s-text-field` | `label`, `placeholder`, `value`; button beside it → wrap in an inline `s-stack`. |
| `Tooltip` | `s-tooltip` | trigger via `interestFor` (see tooltip note). |
| `Spinner` | `s-spinner` | |

## Spacing keywords

Padding / gap / size use a **middle-out keyword scale**, not the old numeric
tokens (`400`, `300`, …). Ascending: `small-500` (smallest) → `small-400` →
`small-300` → `small-200` → `small-100` → `small` → **`base`** (default) →
`large` → `large-100` → … → `large-500` (largest). Also `none`.

Practical mapping from the old tokens: `400` → `base`, `300` → `small`, `200` →
`small-200`/`small-300`, `150` → `small-300`. Exact px parity isn't achievable;
match the rhythm, not the pixel.

`borderRadius`: `none | small-200 | small-100 | small | base | large | large-100 | large-200`.
`border` shorthand: `base` (width), optional `ColorKeyword` + style.
`ColorKeyword` (background / borderColor): `transparent | subdued | base | strong`.

## Typography

`s-text` has no size/weight variants like Polaris React. Map by element + attrs:

- `Text variant="headingSm|headingMd" ...` → `s-heading`
- `Text variant="bodyMd" as="p"` → `s-paragraph`
- `Text variant="bodySm" tone="subdued"` → `s-text color="subdued"` (size is contextual)
- `fontWeight="semibold|medium|bold"` → `s-text type="strong"`
- `tone` values: `info | success | warning | critical | caution | neutral | auto`
- `color` values (intensity): `base | subdued`

## Deviations (recorded per the convert rule)

- **`s-page` has no subtitle** slot/attribute. The page subtitle is rendered as a
  subdued paragraph (`<s-paragraph color="subdued">`) directly under the heading.
- **Success box → banner.** The old green `Box background="bg-surface-success"`
  (there is no success `background` keyword) becomes `<s-banner tone="success">`,
  which is the idiomatic green success block and auto-renders its tick icon.
- **Tooltip content** only accepts text / paragraphs, so a rich `List` tooltip
  becomes a short paragraph.
- **Connection status dot: KEPT.** Polaris React `Badge progress` (filled/hollow
  dot, no colour fill) has no `s-badge` equivalent, but `s-badge` **does** render
  slotted content — a small CSS-circle `<span>` (filled `currentColor` when
  connected, `1.5px` border when not) reproduces the exact look. So we kept the
  dot rather than falling back to `tone`. See `ConnectionStatusBadge.tsx`.

## Tooltip pattern

```tsx
<s-button interestFor="my-tip"><s-icon type="info" /></s-button>
<s-tooltip id="my-tip">Short explanatory text.</s-tooltip>
```

The trigger's `interestFor` matches the `s-tooltip`'s `id`. Tooltip children are
text/paragraphs only.

## Modal pattern

`s-modal` opens via the **invoker command API**, and its action slots are
**camelCase** (confirmed from the shadow DOM: `primaryAction`, `secondaryActions`
— NOT kebab).

```tsx
<s-button command="show" commandFor="my-modal">Open</s-button>
...
<s-modal id="my-modal" heading="Title">
  <s-paragraph>Body…</s-paragraph>
  <s-button slot="secondaryActions" command="hide" commandFor="my-modal">Cancel</s-button>
  <s-button slot="primaryAction" tone="critical" command="hide" commandFor="my-modal" onClick={confirm}>
    Confirm
  </s-button>
</s-modal>
```

## Modals, inputs & slots (learned in the Inbox port)

- **`s-modal` has no `show()` / `hide()` / `open` attribute.** It opens/closes
  ONLY via the invoker command API, and the command fires reliably **only from a
  real `<s-button command="show|hide" commandfor="id">`** — a native `<button>`,
  or an `s-button` slotted into *another* component's shadow (e.g. the `s-page`
  header), will NOT fire it. To close programmatically, click a hidden
  `<s-button command="hide" commandfor="id" hidden>` via a ref.
- **A modal triggered from the `s-page` header** (a primary action) can't drive
  an `s-modal` this way — use a **plain controlled overlay** (`position:fixed`
  backdrop + a state flag) instead. See `NewConversationModal`.
- **`s-modal` action slots are camelCase**: `primaryAction`, `secondaryActions`
  (from the shadow DOM — NOT kebab).
- **`s-page` slots**: `heading` attr; back link → `breadcrumb-actions` slot;
  **primary action → `primaryAction` (camelCase)**; secondary → `secondary-actions`.
  (Mixed casing — trust the element's shadow `<slot name>`.)
- **Controlled `s-text-field`** doesn't map to React `onChange`. Drive it
  imperatively: attach a native `input` listener and read `.value`, push external
  values back onto the element. Reusable wrapper: `app/components/TextInput.tsx`.
  For a multiline composer, a plain styled `<textarea>` is simpler and reliable.
- **`s-text-field` help text** is the `details` attribute; hide the label with
  `labelAccessibilityVisibility="exclusive"`.

## React ⇄ custom-element notes

- Pass web-component props in **camelCase** (`borderRadius`, `accessibilityLabel`,
  `interestFor`) — React 19 sets them as element properties. Slot names are the
  exception: use the element's exact slot string (often camelCase, e.g. the modal).
- JSX types for `<s-*>` live in `app/types/shopify.d.ts` — permissive (any attr)
  with the common props named.
- Text fields read cleanest **uncontrolled**: a `ref`, read `.value` on submit.
