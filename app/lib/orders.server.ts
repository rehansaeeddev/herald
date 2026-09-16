import db from "../db.server";
import { normalizeWaId } from "./phone";
import { getActiveRecoveryAutomations } from "./automations.server";
import { cancelPendingJobs, enqueueJob } from "./scheduler.server";

/**
 * Carts & orders: ingest Shopify checkout/order webhooks into our DB, and read
 * them back for the page. Read-only for now — no messages are sent here. The
 * abandoned-cart / COD automations are built on top of this data later.
 *
 * Webhook payloads are the REST-shaped JSON Shopify sends; we defensively read
 * only the fields we need and tolerate missing ones.
 */

// ---- shared payload helpers ------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

function pickPhone(p: Json): string | null {
  return (
    p?.phone ||
    p?.customer?.phone ||
    p?.shipping_address?.phone ||
    p?.billing_address?.phone ||
    null
  );
}

function pickName(p: Json): string | null {
  const c = p?.customer;
  const s = p?.shipping_address;
  const first = c?.first_name || s?.first_name || "";
  const last = c?.last_name || s?.last_name || "";
  const name = `${first} ${last}`.trim();
  return name || null;
}

function pickLineItems(p: Json): { title: string; quantity: number }[] {
  const items = Array.isArray(p?.line_items) ? p.line_items : [];
  return items.map((li: Json) => ({
    title: String(li?.title ?? "Item"),
    quantity: Number(li?.quantity ?? 1),
  }));
}

function toCents(price: unknown): number {
  const n = parseFloat(String(price ?? "0"));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

function isCodOrder(p: Json): boolean {
  const gateways: string[] = Array.isArray(p?.payment_gateway_names)
    ? p.payment_gateway_names
    : [];
  const codRe = /cash on delivery|\bcod\b/i;
  return gateways.some((g) => codRe.test(g)) || codRe.test(String(p?.gateway ?? ""));
}

// ---- ingest (from webhooks) ------------------------------------------------

/** Upsert a checkout from checkouts/create or checkouts/update. */
export async function upsertCheckoutFromWebhook(shop: string, payload: Json) {
  const checkoutId = String(payload?.id ?? payload?.token ?? "");
  if (!checkoutId) return;
  const phone = pickPhone(payload);
  const completedAt = payload?.completed_at ? new Date(payload.completed_at) : null;
  await saveCheckout(shop, {
    checkoutId,
    customerName: pickName(payload),
    phone,
    email: payload?.email ?? null,
    lineItems: pickLineItems(payload),
    totalCents: toCents(payload?.total_price),
    currency: payload?.currency ?? payload?.presentment_currency ?? null,
    abandonedAt: new Date(payload?.updated_at || payload?.created_at || Date.now()),
    completedAt,
  });

  // Auto-fire: schedule recovery sends for a live, incomplete checkout with a
  // phone. dedupeKey keeps repeated checkouts/update webhooks from double-
  // enqueuing; completing the order cancels these (see below). Backfill does NOT
  // go through this path, so syncing old carts never triggers sends.
  if (!completedAt && phone) {
    const waId = normalizeWaId(phone);
    const autos = await getActiveRecoveryAutomations(shop);
    for (const a of autos) {
      await enqueueJob({
        shop,
        kind: "automation_send",
        automationId: a.id,
        waId,
        contactName: pickName(payload),
        phone,
        templateName: a.templateName,
        language: a.language,
        variables: [],
        runAt: new Date(Date.now() + a.delayMinutes * 60000),
        dedupeKey: `auto:${checkoutId}:${a.id}`,
      });
    }
  }
}

/** Upsert an order from orders/create, orders/paid or orders/updated. */
export async function upsertOrderFromWebhook(shop: string, payload: Json) {
  const orderId = String(payload?.id ?? "");
  if (!orderId) return;
  const phone = pickPhone(payload);
  const checkoutId = payload?.checkout_id
    ? String(payload.checkout_id)
    : payload?.checkout_token
      ? String(payload.checkout_token)
      : null;
  await saveOrder(shop, {
    orderId,
    orderNumber: payload?.name ?? (payload?.order_number ? `#${payload.order_number}` : null),
    customerName: pickName(payload),
    phone,
    email: payload?.email ?? null,
    lineItems: pickLineItems(payload),
    totalCents: toCents(payload?.total_price),
    currency: payload?.currency ?? null,
    financialStatus: payload?.financial_status ?? null,
    fulfillmentStatus: payload?.fulfillment_status ?? null,
    isCod: isCodOrder(payload),
    checkoutId,
    processedAt: payload?.processed_at ? new Date(payload.processed_at) : new Date(),
  });

  // Stop-on-recovery: the cart converted, so cancel any pending recovery sends.
  if (checkoutId) {
    await cancelPendingJobs(shop, `auto:${checkoutId}:`);
  }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- shared DB writers (used by both webhook and backfill paths) -----------

type CheckoutInput = {
  checkoutId: string;
  customerName: string | null;
  phone: string | null;
  email: string | null;
  lineItems: { title: string; quantity: number }[];
  totalCents: number;
  currency: string | null;
  abandonedAt: Date;
  completedAt: Date | null;
};

async function saveCheckout(shop: string, input: CheckoutInput) {
  const data = {
    shop,
    checkoutId: input.checkoutId,
    customerName: input.customerName,
    phone: input.phone,
    waId: input.phone ? normalizeWaId(input.phone) : null,
    email: input.email,
    lineItems: input.lineItems,
    totalCents: input.totalCents,
    currency: input.currency,
    abandonedAt: input.abandonedAt,
    // A completed checkout converted → recovered; otherwise it's still open.
    status: input.completedAt ? "recovered" : "open",
    recoveredAt: input.completedAt,
  };
  await db.checkout.upsert({
    where: { shop_checkoutId: { shop, checkoutId: input.checkoutId } },
    update: data,
    create: data,
  });
}

type OrderInput = {
  orderId: string;
  orderNumber: string | null;
  customerName: string | null;
  phone: string | null;
  email: string | null;
  lineItems: { title: string; quantity: number }[];
  totalCents: number;
  currency: string | null;
  financialStatus: string | null;
  fulfillmentStatus: string | null;
  isCod: boolean;
  checkoutId: string | null;
  processedAt: Date | null;
};

async function saveOrder(shop: string, input: OrderInput) {
  const data = {
    shop,
    orderId: input.orderId,
    orderNumber: input.orderNumber,
    customerName: input.customerName,
    phone: input.phone,
    waId: input.phone ? normalizeWaId(input.phone) : null,
    email: input.email,
    lineItems: input.lineItems,
    totalCents: input.totalCents,
    currency: input.currency,
    financialStatus: input.financialStatus,
    fulfillmentStatus: input.fulfillmentStatus,
    isCod: input.isCod,
    checkoutId: input.checkoutId,
    processedAt: input.processedAt,
  };
  await db.shopOrder.upsert({
    where: { shop_orderId: { shop, orderId: input.orderId } },
    update: data,
    create: data,
  });
  // Recovery attribution: if this order came from a tracked checkout, mark it.
  if (input.checkoutId) {
    await db.checkout.updateMany({
      where: { shop, checkoutId: input.checkoutId, status: "open" },
      data: { status: "recovered", recoveredAt: new Date(), recoveredOrderId: input.orderId },
    });
  }
}

// ---- backfill (one-time pull from the Admin GraphQL API) -------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
type AdminClient = { graphql: (query: string) => Promise<Response> };

/** "gid://shopify/Order/12345" → "12345" (matches the numeric webhook id). */
function gidToId(gid: string): string {
  return String(gid ?? "").split("/").pop() ?? "";
}

function moneyToCents(set: any): number {
  const amount = parseFloat(set?.shopMoney?.amount ?? "0");
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

function gqlLineItems(conn: any): { title: string; quantity: number }[] {
  const edges = conn?.edges ?? [];
  return edges.map((e: any) => ({
    title: String(e?.node?.title ?? "Item"),
    quantity: Number(e?.node?.quantity ?? 1),
  }));
}

function gqlName(customer: any, address: any): string | null {
  const first = customer?.firstName || address?.firstName || "";
  const last = customer?.lastName || address?.lastName || "";
  const name = `${first} ${last}`.trim();
  return name || null;
}

const ORDERS_QUERY = `
  query HeraldBackfillOrders {
    orders(first: 100, sortKey: PROCESSED_AT, reverse: true) {
      edges { node {
        id
        name
        phone
        processedAt
        displayFinancialStatus
        displayFulfillmentStatus
        paymentGatewayNames
        totalPriceSet { shopMoney { amount currencyCode } }
        customer { firstName lastName phone }
        shippingAddress { phone firstName lastName }
        lineItems(first: 20) { edges { node { title quantity } } }
      } }
    }
  }`;

const ABANDONED_QUERY = `
  query HeraldBackfillAbandoned {
    abandonedCheckouts(first: 100, sortKey: CREATED_AT, reverse: true) {
      edges { node {
        id
        createdAt
        updatedAt
        completedAt
        totalPriceSet { shopMoney { amount currencyCode } }
        customer { firstName lastName phone }
        billingAddress { phone firstName lastName }
        shippingAddress { phone firstName lastName }
        lineItems(first: 20) { edges { node { title quantity } } }
      } }
    }
  }`;

/**
 * One-time pull of recent orders + abandoned checkouts from the Admin API into
 * our DB, so the page shows existing data without waiting for new webhook
 * events. Idempotent — upserts by Shopify id, so re-running just refreshes.
 */
export async function backfillFromShopify(
  shop: string,
  admin: AdminClient,
): Promise<{ orders: number; checkouts: number; error?: string }> {
  let orders = 0;
  let checkouts = 0;
  const gqlErrors: string[] = [];
  try {
    const oRes = await admin.graphql(ORDERS_QUERY);
    const oJson: any = await oRes.json();
    if (oJson?.errors?.length) {
      gqlErrors.push(...oJson.errors.map((e: any) => e.message));
    }
    for (const edge of oJson?.data?.orders?.edges ?? []) {
      const n = edge.node;
      const phone = n?.phone || n?.customer?.phone || n?.shippingAddress?.phone || null;
      const gateways: string[] = n?.paymentGatewayNames ?? [];
      const isCod = gateways.some((g) => /cash on delivery|\bcod\b/i.test(g));
      await saveOrder(shop, {
        orderId: gidToId(n.id),
        orderNumber: n?.name ?? null,
        customerName: gqlName(n?.customer, n?.shippingAddress),
        phone,
        email: null, // email is a protected field we don't request/need here
        lineItems: gqlLineItems(n?.lineItems),
        totalCents: moneyToCents(n?.totalPriceSet),
        currency: n?.totalPriceSet?.shopMoney?.currencyCode ?? null,
        financialStatus: n?.displayFinancialStatus ?? null,
        fulfillmentStatus: n?.displayFulfillmentStatus ?? null,
        isCod,
        checkoutId: null, // GraphQL orders don't expose the checkout id here
        processedAt: n?.processedAt ? new Date(n.processedAt) : null,
      });
      orders++;
    }

    const cRes = await admin.graphql(ABANDONED_QUERY);
    const cJson: any = await cRes.json();
    if (cJson?.errors?.length) {
      gqlErrors.push(...cJson.errors.map((e: any) => e.message));
    }
    for (const edge of cJson?.data?.abandonedCheckouts?.edges ?? []) {
      const n = edge.node;
      const phone =
        n?.customer?.phone || n?.shippingAddress?.phone || n?.billingAddress?.phone || null;
      await saveCheckout(shop, {
        checkoutId: gidToId(n.id),
        customerName: gqlName(n?.customer, n?.shippingAddress || n?.billingAddress),
        phone,
        email: null, // email is a protected field we don't request/need here
        lineItems: gqlLineItems(n?.lineItems),
        totalCents: moneyToCents(n?.totalPriceSet),
        currency: n?.totalPriceSet?.shopMoney?.currencyCode ?? null,
        abandonedAt: new Date(n?.updatedAt || n?.createdAt || Date.now()),
        completedAt: n?.completedAt ? new Date(n.completedAt) : null,
      });
      checkouts++;
    }
  } catch (err) {
    console.error("[backfill] failed", err);
    return { orders, checkouts, error: (err as Error).message };
  }
  // Surface GraphQL field/permission errors only when nothing was ingested —
  // otherwise a partial success is fine and we report the counts.
  if (gqlErrors.length && orders === 0 && checkouts === 0) {
    console.error("[backfill] GraphQL errors", gqlErrors);
    return { orders, checkouts, error: gqlErrors[0] };
  }
  return { orders, checkouts };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- read (for the page) ---------------------------------------------------

export type CheckoutRow = {
  id: string;
  customerName: string;
  phone: string | null;
  waId: string | null;
  items: string;
  itemCount: number;
  totalCents: number;
  currency: string | null;
  abandoned: string; // relative time
  contacted: boolean;
  recovered: boolean;
  recoveredOrderNumber: string | null;
};

export type OrderRow = {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string | null;
  totalCents: number;
  currency: string | null;
  financialStatus: string | null;
  fulfillmentStatus: string | null;
  isCod: boolean;
  codStatus: string;
  processed: string;
};

export type CartMetrics = {
  recoveredRevenueCents: number;
  recoveredCount: number;
  cartsInWindow: number;
  recoveryRate: number; // percent
  currency: string | null;
  codConfirmationRate: number; // percent
  codWaiting: number;
  missingPhone: number;
};

const WINDOW_DAYS = 3;

function relativeTime(date: Date | null): string {
  if (!date) return "—";
  const min = Math.floor((Date.now() - date.getTime()) / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function itemsSummary(lineItems: unknown): { text: string; count: number } {
  const items = Array.isArray(lineItems)
    ? (lineItems as { title: string; quantity: number }[])
    : [];
  const count = items.reduce((n, li) => n + (li.quantity || 1), 0);
  const text = items
    .map((li) => (li.quantity > 1 ? `${li.title} × ${li.quantity}` : li.title))
    .join(", ");
  return { text: text || "—", count };
}

export async function listAbandonedCheckouts(shop: string): Promise<CheckoutRow[]> {
  const rows = await db.checkout.findMany({
    where: { shop, status: "open" },
    orderBy: { abandonedAt: "desc" },
    take: 100,
  });
  return rows.map((c) => {
    const { text, count } = itemsSummary(c.lineItems);
    return {
      id: c.id,
      customerName: c.customerName || c.phone || "Guest shopper",
      phone: c.phone,
      waId: c.waId,
      items: text,
      itemCount: count,
      totalCents: c.totalCents,
      currency: c.currency,
      abandoned: relativeTime(c.abandonedAt),
      contacted: Boolean(c.contactedAt),
      recovered: false,
      recoveredOrderNumber: null,
    };
  });
}

/** A single checkout, for sending a recovery message. */
export async function getCheckout(shop: string, id: string) {
  return db.checkout.findFirst({ where: { shop, id } });
}

/** A single order (for sending a COD confirmation request). */
export async function getShopOrder(shop: string, id: string) {
  return db.shopOrder.findFirst({ where: { shop, id } });
}

/** Mark a COD order as awaiting the customer's reply. */
export async function markCodPending(shop: string, id: string) {
  await db.shopOrder.updateMany({ where: { shop, id }, data: { codStatus: "pending" } });
}

const COD_CONFIRM_RE = /\b(confirm(ed)?|yes|yep|yeah|ok(ay)?|haan?|ji|sahi|correct|👍|✅)\b/i;
const COD_DECLINE_RE = /\b(cancel|no|nope|nahi+|stop|don'?t|reject)\b/i;

/**
 * Interpret an inbound reply as a COD confirmation/decline for that contact's
 * most recent pending COD order. Returns the new status, or null if the text
 * isn't a yes/no or there's no pending COD order for this number.
 */
export async function applyCodReply(
  shop: string,
  waId: string,
  text: string | null,
): Promise<"confirmed" | "declined" | null> {
  if (!text) return null;
  const confirm = COD_CONFIRM_RE.test(text);
  const decline = COD_DECLINE_RE.test(text);
  if (!confirm && !decline) return null;

  const order = await db.shopOrder.findFirst({
    where: { shop, waId, isCod: true, codStatus: "pending" },
    orderBy: { processedAt: "desc" },
  });
  if (!order) return null;

  // Decline wins if both keywords appear (safer default).
  const status = decline ? "declined" : "confirmed";
  await db.shopOrder.updateMany({ where: { shop, id: order.id }, data: { codStatus: status } });
  return status;
}

/** Stamp a checkout as contacted (after a recovery send). */
export async function markCheckoutContacted(shop: string, id: string) {
  await db.checkout.updateMany({ where: { shop, id }, data: { contactedAt: new Date() } });
}

export async function listOrders(shop: string): Promise<OrderRow[]> {
  const rows = await db.shopOrder.findMany({
    where: { shop },
    orderBy: { processedAt: "desc" },
    take: 100,
  });
  return rows.map(toOrderRow);
}

export async function listCodOrders(shop: string): Promise<OrderRow[]> {
  const rows = await db.shopOrder.findMany({
    where: { shop, isCod: true },
    orderBy: { processedAt: "desc" },
    take: 100,
  });
  return rows.map(toOrderRow);
}

function toOrderRow(o: {
  id: string;
  orderNumber: string | null;
  customerName: string | null;
  phone: string | null;
  totalCents: number;
  currency: string | null;
  financialStatus: string | null;
  fulfillmentStatus: string | null;
  isCod: boolean;
  codStatus: string;
  processedAt: Date | null;
}): OrderRow {
  return {
    id: o.id,
    orderNumber: o.orderNumber || "—",
    customerName: o.customerName || o.phone || "Guest",
    phone: o.phone,
    totalCents: o.totalCents,
    currency: o.currency,
    financialStatus: o.financialStatus,
    fulfillmentStatus: o.fulfillmentStatus,
    isCod: o.isCod,
    codStatus: o.codStatus,
    processed: relativeTime(o.processedAt),
  };
}

export async function getCartMetrics(shop: string): Promise<CartMetrics> {
  const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);

  const [recovered, openCheckouts, codOrders] = await Promise.all([
    db.checkout.findMany({
      where: { shop, status: "recovered", recoveredAt: { gte: since } },
    }),
    db.checkout.findMany({ where: { shop, status: "open" } }),
    db.shopOrder.findMany({ where: { shop, isCod: true, processedAt: { gte: since } } }),
  ]);

  const recoveredCount = recovered.length;
  const recoveredRevenueCents = recovered.reduce((sum, c) => sum + c.totalCents, 0);
  const withPhone = openCheckouts.filter((c) => c.phone);
  const missingPhone = openCheckouts.length - withPhone.length;
  const cartsInWindow = recoveredCount + withPhone.length;
  const recoveryRate = cartsInWindow
    ? Math.round((recoveredCount / cartsInWindow) * 100)
    : 0;

  const codConfirmed = codOrders.filter((o) => o.codStatus === "confirmed").length;
  const codWaiting = codOrders.filter((o) => o.codStatus === "pending").length;
  const codConfirmationRate = codOrders.length
    ? Math.round((codConfirmed / codOrders.length) * 100)
    : 0;

  const currency =
    recovered[0]?.currency ?? openCheckouts[0]?.currency ?? codOrders[0]?.currency ?? null;

  return {
    recoveredRevenueCents,
    recoveredCount,
    cartsInWindow,
    recoveryRate,
    currency,
    codConfirmationRate,
    codWaiting,
    missingPhone,
  };
}
