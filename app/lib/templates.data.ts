/**
 * Template fixtures for the Templates module (list + detail).
 *
 * These mirror how Meta returns message templates: a name (snake_case, unique
 * per WABA), a category (Marketing / Utility / Authentication), a language, a
 * review status, and a body with {{named}} placeholders. `usedIn` is how many
 * automations/campaigns reference the template; `updatedRank` drives the
 * default "Updated ↓" sort (higher = more recent) so it doesn't depend on
 * parsing the human label.
 *
 * Replace this module with a real Meta fetch (GET /{waba-id}/message_templates)
 * when we wire live templates — the list/detail routes only depend on this shape.
 */
export type TemplateStatus = "approved" | "in_review" | "rejected" | "draft";
export type TemplateCategory = "Marketing" | "Utility" | "Authentication";

/** The four WhatsApp button kinds we support in the editor. */
export type ButtonType = "visit_website" | "quick_reply" | "copy_code" | "call";

export type TemplateButton = {
  type: ButtonType;
  text: string;
  /** URL (visit_website), phone (call), or offer code (copy_code). */
  value?: string;
};

/**
 * Exactly what a SEND needs for a template, computed from Meta's components.
 * Drives the param inputs in the send modals and prevents error 132012 (params
 * that don't match the template's structure).
 */
export type TemplateSendSpec = {
  headerFormat: "NONE" | "TEXT" | "IMAGE" | "VIDEO" | "DOCUMENT";
  headerHasVar: boolean; // TEXT header containing a {{var}}
  bodyVars: string[]; // positional body variable names, in order
  buttons: {
    index: number;
    subType: "url" | "copy_code" | "quick_reply" | "phone_number";
    needsParam: "url_suffix" | "coupon" | null;
  }[];
};

export type Template = {
  id: string;
  /** Meta's numeric template id (present on synced templates; needed to edit). */
  metaId?: string;
  name: string;
  body: string;
  status: TemplateStatus;
  category: TemplateCategory;
  language: string;
  usedIn: number | null;
  updatedLabel: string;
  updatedRank: number;
  rejectedReason?: string;
  header?: string;
  footer?: string;
  /** Plain button labels — used by the WhatsApp preview. */
  buttons?: string[];
  /** Full button specs — used by the editor's Buttons section. */
  buttonSpecs?: TemplateButton[];
  /** Example values Meta reviews with, keyed by variable name. */
  sampleValues?: Record<string, string>;
  /** What a send needs (header/body/button params) — computed from Meta. */
  sendSpec?: TemplateSendSpec;
};

/** Store identity shown in the WhatsApp preview header. */
export const STORE_NAME = "Aurora Skin";

export const BUTTON_TYPE_LABEL: Record<ButtonType, string> = {
  visit_website: "Visit website",
  quick_reply: "Quick reply",
  copy_code: "Copy code",
  call: "Call phone number",
};

/** Variables the editor lets you insert into the body (the "Insert:" chips). */
export const INSERT_VARS: { key: string; label: string }[] = [
  { key: "first_name", label: "First name" },
  { key: "shop_name", label: "Shop name" },
  { key: "cart_items", label: "Cart items" },
  { key: "cart_total", label: "Cart total" },
  { key: "order_number", label: "Order number" },
  { key: "order_total", label: "Order total" },
  { key: "delivery_date", label: "Delivery date" },
  { key: "tracking_number", label: "Tracking number" },
  { key: "product_name", label: "Product name" },
  { key: "discount_code", label: "Discount code" },
  { key: "discount_value", label: "Discount value" },
];

/** Unique {{variable}} names in the order they first appear in the body. */
export function extractVariables(body: string): string[] {
  const out: string[] = [];
  const re = /\{\{\s*([a-z0-9_]+)\s*\}\}/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    const key = m[1].toLowerCase();
    if (!out.includes(key)) out.push(key);
  }
  return out;
}

/** Status → { label, Polaris Badge tone } for the status column and detail badge. */
export const STATUS_META: Record<
  TemplateStatus,
  { label: string; tone?: "success" | "attention" | "critical" }
> = {
  approved: { label: "Approved", tone: "success" },
  in_review: { label: "In review", tone: "attention" },
  rejected: { label: "Rejected", tone: "critical" },
  draft: { label: "Draft" }, // default (neutral) badge
};

/** Sample values so the detail preview shows real text, not raw {{placeholders}}. */
const SAMPLE_VARS: Record<string, string> = {
  first_name: "Olivia",
  product_name: "Overnight Serum",
  discount_value: "10%",
  discount_code: "COMEBACK10",
  shop_name: STORE_NAME,
  order_number: "#1042",
  order_total: "PKR 3,890",
  cart_items: "Canvas Tote",
  cart_total: "PKR 2,600",
  delivery_date: "Sep 18",
  tracking_number: "TRK123456",
};

/** Default example value for a variable (sampleValues override this). */
export function sampleValueFor(key: string): string {
  return SAMPLE_VARS[key.toLowerCase()] ?? "";
}

/**
 * Replace {{named}} placeholders for the WhatsApp preview. `values` (a
 * template's example values) win; otherwise fall back to the shared defaults.
 */
export function renderTemplateBody(
  body: string,
  values?: Record<string, string>,
): string {
  return body.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (whole, key: string) => {
    const k = key.toLowerCase();
    const v = values?.[k] ?? SAMPLE_VARS[k];
    return v && v.length ? v : whole;
  });
}

export const TEMPLATES: Template[] = [
  {
    id: "winback_offer",
    name: "winback_offer",
    status: "in_review",
    category: "Marketing",
    language: "English",
    usedIn: 1,
    updatedLabel: "7h ago",
    updatedRank: 16,
    header: "No header",
    body:
      "We miss you, {{first_name}}! Here's {{discount_value}} off anything in the store with code {{discount_code}}. Our new arrivals are waiting for you.",
    buttons: ["Shop new arrivals", "Stop promotions"],
    buttonSpecs: [
      { type: "visit_website", text: "Shop new arrivals", value: "Store link" },
      { type: "quick_reply", text: "Stop promotions" },
    ],
    sampleValues: { first_name: "Olivia", discount_value: "10%", discount_code: "COMEBACK10" },
  },
  {
    id: "browse_reminder",
    name: "browse_reminder",
    status: "draft",
    category: "Marketing",
    language: "English",
    usedIn: null,
    updatedLabel: "2d ago",
    updatedRank: 15,
    body:
      "Hi {{first_name}}, still thinking about the {{product_name}}? It's one of our best-sellers and going fast. Want us to hold one for you?",
    buttons: ["View product"],
  },
  {
    id: "back_in_stock",
    name: "back_in_stock",
    status: "approved",
    category: "Marketing",
    language: "English",
    usedIn: 3,
    updatedLabel: "3d ago",
    updatedRank: 14,
    body:
      "Good news, {{first_name}}: {{product_name}} is back in stock. It sold out in 3 days last time, so grab yours before it's gone.",
    buttons: ["Buy now"],
  },
  {
    id: "vip_early_access",
    name: "vip_early_access",
    status: "approved",
    category: "Marketing",
    language: "English",
    usedIn: 3,
    updatedLabel: "4d ago",
    updatedRank: 13,
    body:
      "You're on the VIP list, {{first_name}} ✨ Our autumn collection drops tomorrow, but you can shop it 24 hours early. Enjoy!",
    buttons: ["Shop early"],
  },
  {
    id: "flash_sale_friday",
    name: "flash_sale_friday",
    status: "rejected",
    category: "Marketing",
    language: "English",
    usedIn: 1,
    updatedLabel: "Sep 5",
    updatedRank: 12,
    body: "{{first_name}}, flash sale Friday — 30% off everything with code {{discount_code}}",
    rejectedReason:
      "Variables can't be at the start or end of the message. Add some words before {{first_name}} and after {{discount_code}}, then submit again.",
    buttons: ["Shop the sale"],
  },
  {
    id: "labor_day_sale",
    name: "labor_day_sale",
    status: "approved",
    category: "Marketing",
    language: "English",
    usedIn: 1,
    updatedLabel: "Aug 31",
    updatedRank: 11,
    body:
      "Our Labor Day sale is live, {{first_name}}! Take 20% off everything with code {{discount_code}}. Ends Monday at midnight.",
    buttons: ["Shop the sale"],
  },
  {
    id: "welcome_subscriber",
    name: "welcome_subscriber",
    status: "approved",
    category: "Marketing",
    language: "English",
    usedIn: 1,
    updatedLabel: "Aug 27",
    updatedRank: 10,
    body:
      "Welcome to {{shop_name}} on WhatsApp, {{first_name}}! 👋 You'll hear about new drops, restocks, and subscriber-only deals here first.",
  },
  {
    id: "review_request",
    name: "review_request",
    status: "approved",
    category: "Marketing",
    language: "English",
    usedIn: 1,
    updatedLabel: "Aug 25",
    updatedRank: 9,
    body:
      "Hi {{first_name}}, how are you liking your {{product_name}}? It takes 30 seconds to leave a review — and it really helps us out.",
    buttons: ["Leave a review"],
  },
  {
    id: "new_arrival",
    name: "new_arrival",
    status: "approved",
    category: "Marketing",
    language: "English",
    usedIn: 3,
    updatedLabel: "Aug 20",
    updatedRank: 8,
    body:
      "Meet the new {{product_name}}: a gentle overnight treatment for smoother skin by morning. Launching this week — be the first to try it.",
    buttons: ["Discover it"],
  },
  {
    id: "cod_confirmation",
    name: "cod_confirmation",
    status: "approved",
    category: "Utility",
    language: "English",
    usedIn: 1,
    updatedLabel: "Aug 15",
    updatedRank: 7,
    body:
      "Hi {{first_name}}, you placed order {{order_number}} for {{order_total}} with cash on delivery. Reply YES to confirm so we can ship it.",
  },
  {
    id: "cart_reminder_1",
    name: "cart_reminder_1",
    status: "approved",
    category: "Marketing",
    language: "English",
    usedIn: 1,
    updatedLabel: "Aug 5",
    updatedRank: 6,
    body:
      "Hi {{first_name}}, you left something behind 👀 Your *{{cart_items}}* is still waiting in your cart. Checkout takes less than a minute.",
    buttons: ["Complete order"],
  },
  {
    id: "cart_reminder_2_discount",
    name: "cart_reminder_2_discount",
    status: "approved",
    category: "Marketing",
    language: "English",
    usedIn: 1,
    updatedLabel: "Aug 5",
    updatedRank: 5,
    body:
      "Still thinking it over, {{first_name}}? Here's *{{discount_value}} off* your cart with code {{discount_code}}. Valid for 24 hours.",
    buttons: ["Complete order"],
  },
  {
    id: "cart_last_call",
    name: "cart_last_call",
    status: "approved",
    category: "Marketing",
    language: "English",
    usedIn: 1,
    updatedLabel: "Aug 5",
    updatedRank: 4,
    body:
      "Last call, {{first_name}} ⌛ We can only hold your cart ({{cart_total}}) a little longer before items go back on sale to everyone.",
    buttons: ["Check out now"],
  },
  {
    id: "order_confirmation",
    name: "order_confirmation",
    status: "approved",
    category: "Utility",
    language: "English",
    usedIn: 1,
    updatedLabel: "Jul 21",
    updatedRank: 3,
    body:
      "Thanks for your order, {{first_name}}! 🎉 We've received order {{order_number}} and we're getting it ready. We'll let you know when it ships.",
  },
  {
    id: "shipping_update",
    name: "shipping_update",
    status: "approved",
    category: "Utility",
    language: "English",
    usedIn: 1,
    updatedLabel: "Jul 21",
    updatedRank: 2,
    body:
      "Good news, {{first_name}}! Order {{order_number}} has shipped and should arrive in 2–4 working days. Track it with the button below.",
    buttons: ["Track order"],
  },
  {
    id: "seasonal_sale",
    name: "seasonal_sale",
    status: "approved",
    category: "Marketing",
    language: "English",
    usedIn: 2,
    updatedLabel: "May 31",
    updatedRank: 1,
    body:
      "Our seasonal sale is on, {{first_name}}! Take {{discount_value}} off everything — no minimum spend. Ends Sunday.",
    buttons: ["Shop now"],
  },
];

export function getTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}
