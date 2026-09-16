import db from "../db.server";
import { unauthenticated } from "../shopify.server";
import { normalizeWaId } from "./phone";

/**
 * Data-access helpers for the Inbox. A Conversation is a WhatsApp thread with a
 * Contact; Messages hang off it. The list + thread shapes here are safe to send
 * to the browser (no secrets).
 */

export type ConversationListItem = {
  id: string;
  name: string;
  waId: string;
  phone: string | null;
  snippet: string;
  when: string;
  unread: boolean;
  ordersCount: number;
  tags: string[];
  shopifyCustomerId: string | null;
};

export type ThreadMessage = {
  id: string;
  direction: string; // "inbound" | "outbound"
  fromBot: boolean;
  type: string;
  body: string | null;
  templateName: string | null;
  mediaId: string | null;
  mediaType: string | null;
  status: string;
  time: string;
};

export type ConversationThread = {
  id: string;
  name: string;
  waId: string;
  phone: string | null;
  email: string | null;
  ordersCount: number;
  totalSpendCents: number;
  /** When we first saw this contact (proxy for "customer since"). */
  customerSince: string | null;
  tags: string[];
  shopifyCustomerId: string | null;
  /** Marketing consent — required by Meta before sending marketing templates. */
  optIn: boolean;
  optInSource: string | null;
  optInLabel: string | null;
  windowOpen: boolean;
  windowLabel: string | null;
  messages: ThreadMessage[];
};

export async function listConversations(
  shop: string,
): Promise<ConversationListItem[]> {
  const rows = await db.conversation.findMany({
    where: { shop },
    include: { contact: true },
    orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
    take: 200,
  });
  return rows.map((c) => ({
    id: c.id,
    name: c.contact.name ?? c.contact.waId,
    waId: c.contact.waId,
    phone: c.contact.phone,
    snippet: c.lastMessagePreview ?? "",
    when: relativeTime(c.lastMessageAt ?? c.createdAt),
    unread: c.unread,
    ordersCount: c.contact.ordersCount,
    tags: asStringArray(c.contact.tags),
    shopifyCustomerId: c.contact.shopifyCustomerId,
  }));
}

export async function getConversationThread(
  shop: string,
  id: string,
): Promise<ConversationThread | null> {
  const c = await db.conversation.findFirst({
    where: { shop, id },
    include: { contact: true, messages: { orderBy: { timestamp: "asc" } } },
  });
  if (!c) return null;
  const windowOpen = isWindowOpen(c.windowExpiresAt);
  return {
    id: c.id,
    name: c.contact.name ?? c.contact.waId,
    waId: c.contact.waId,
    phone: c.contact.phone,
    email: c.contact.email,
    ordersCount: c.contact.ordersCount,
    totalSpendCents: c.contact.totalSpendCents,
    customerSince: formatMonthYear(c.contact.createdAt),
    tags: asStringArray(c.contact.tags),
    shopifyCustomerId: c.contact.shopifyCustomerId,
    optIn: c.contact.optIn,
    optInSource: c.contact.optInSource,
    optInLabel: c.contact.optInAt ? formatMonthYear(c.contact.optInAt) : null,
    windowOpen,
    windowLabel: windowOpen ? windowRemainingLabel(c.windowExpiresAt!) : null,
    messages: c.messages.map((m) => ({
      id: m.id,
      direction: m.direction,
      fromBot: m.fromBot,
      type: m.type,
      body: m.body,
      templateName: m.templateName,
      mediaId: m.mediaId,
      mediaType: m.mediaType,
      status: m.status,
      time: formatTime(m.timestamp),
    })),
  };
}

/**
 * Upserts the Contact and returns an open Conversation id. Called when the
 * merchant starts a thread with a Shopify customer (manual opt-in — the merchant
 * asserts they have consent to message this known customer).
 */
export async function startConversation(
  shop: string,
  input: {
    waId: string;
    name?: string | null;
    phone?: string | null;
    email?: string | null;
    shopifyCustomerId?: string | null;
    ordersCount?: number;
  },
): Promise<string> {
  // Canonicalize the number so "0306…", "+92 306…" and "92306…" all resolve to
  // one contact instead of duplicates.
  const waId = normalizeWaId(input.waId);
  // Starting a conversation is NOT a consent event: never set or flip opt-in
  // here (that would silently re-subscribe someone who unsubscribed). Consent is
  // captured only through a real opt-in — setContactOptIn, checkout, etc. New
  // contacts default to consentStatus "none" until then.
  const contact = await db.contact.upsert({
    where: { shop_waId: { shop, waId } },
    update: {
      name: input.name ?? undefined,
      phone: input.phone ?? undefined,
      email: input.email ?? undefined,
      shopifyCustomerId: input.shopifyCustomerId ?? undefined,
      ordersCount: input.ordersCount ?? undefined,
    },
    create: {
      shop,
      waId,
      name: input.name ?? null,
      phone: input.phone ?? null,
      email: input.email ?? null,
      shopifyCustomerId: input.shopifyCustomerId ?? null,
      ordersCount: input.ordersCount ?? 0,
    },
  });

  const existing = await db.conversation.findFirst({
    where: { shop, contactId: contact.id, status: "open" },
  });
  if (existing) return existing.id;

  const convo = await db.conversation.create({
    data: { shop, contactId: contact.id, status: "open" },
  });
  return convo.id;
}

/** Records an outbound message and refreshes the conversation's last-message. */
export async function recordOutbound(
  shop: string,
  conversationId: string,
  input: {
    body?: string | null;
    type?: string;
    templateName?: string | null;
    waMessageId?: string | null;
    status?: string;
    fromBot?: boolean;
    mediaId?: string | null;
    mediaType?: string | null;
  },
): Promise<void> {
  const preview =
    input.body?.trim() ||
    (input.mediaId ? `[${input.mediaType ?? "attachment"}]` : "") ||
    (input.templateName ? `Template: ${input.templateName}` : "Message");
  await db.message.create({
    data: {
      shop,
      conversationId,
      direction: "outbound",
      type: input.type ?? "text",
      body: input.body ?? null,
      templateName: input.templateName ?? null,
      mediaId: input.mediaId ?? null,
      mediaType: input.mediaType ?? null,
      waMessageId: input.waMessageId ?? null,
      status: input.status ?? "sent",
      fromBot: input.fromBot ?? false,
    },
  });
  await db.conversation.update({
    where: { id: conversationId },
    data: {
      lastMessagePreview: preview.slice(0, 120),
      lastMessageAt: new Date(),
      unread: false,
    },
  });
}

/**
 * Maps an incoming webhook's phone_number_id to a shop. Falls back to the single
 * connection in dev (the dev-override test number won't match a stored id).
 */
export async function resolveShopByPhoneNumberId(
  phoneNumberId?: string,
): Promise<string | null> {
  if (phoneNumberId) {
    const c = await db.whatsAppConnection.findFirst({ where: { phoneNumberId } });
    if (c) return c.shop;
    if (process.env.WHATSAPP_DEV_PHONE_NUMBER_ID === phoneNumberId) {
      return firstConnectedShop();
    }
    return firstConnectedShop(); // dev: single-tenant fallback
  }
  return firstConnectedShop();
}

async function firstConnectedShop(): Promise<string | null> {
  const c = await db.whatsAppConnection.findFirst({ orderBy: { createdAt: "asc" } });
  return c?.shop ?? null;
}

/**
 * Records an inbound (customer) message: upserts the Contact, opens/finds the
 * conversation, marks it unread, and opens the 24-hour service window.
 */
export async function recordInbound(
  shop: string,
  input: {
    waId: string;
    name?: string | null;
    text?: string | null;
    waMessageId?: string | null;
    type?: string;
    mediaId?: string | null;
    mediaMime?: string | null;
  },
): Promise<void> {
  const contact = await db.contact.upsert({
    where: { shop_waId: { shop, waId: input.waId } },
    update: { name: input.name ?? undefined, lastMessageAt: new Date() },
    create: { shop, waId: input.waId, name: input.name ?? null, lastMessageAt: new Date() },
  });

  let convo = await db.conversation.findFirst({
    where: { shop, contactId: contact.id, status: "open" },
  });
  if (!convo) {
    convo = await db.conversation.create({
      data: { shop, contactId: contact.id, status: "open" },
    });
  }

  const body = input.text?.trim() || `[${input.type ?? "message"}]`;
  await db.message.create({
    data: {
      shop,
      conversationId: convo.id,
      direction: "inbound",
      type: input.type ?? "text",
      body,
      mediaId: input.mediaId ?? null,
      mediaType: input.mediaId ? (input.type ?? null) : null,
      mediaMime: input.mediaMime ?? null,
      waMessageId: input.waMessageId ?? null,
      status: "received",
    },
  });
  await db.conversation.update({
    where: { id: convo.id },
    data: {
      unread: true,
      lastMessagePreview: body.slice(0, 120),
      lastMessageAt: new Date(),
      // Customer just messaged us — free-form replies allowed for 24h.
      windowExpiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    },
  });
}

/**
 * Marks a conversation read when the agent opens it: clears unread, flips its
 * inbound messages to "read", and returns the latest inbound wamid so the caller
 * can send a read receipt to the customer (blue ticks).
 */
export async function markConversationRead(
  shop: string,
  conversationId: string,
): Promise<string | null> {
  const convo = await db.conversation.findFirst({ where: { shop, id: conversationId } });
  if (!convo) return null;
  await db.conversation.update({
    where: { id: conversationId },
    data: { unread: false },
  });
  await db.message.updateMany({
    where: { shop, conversationId, direction: "inbound", status: { not: "read" } },
    data: { status: "read" },
  });
  const lastInbound = await db.message.findFirst({
    where: { shop, conversationId, direction: "inbound" },
    orderBy: { timestamp: "desc" },
  });
  return lastInbound?.waMessageId ?? null;
}

/** Records (or withdraws) a contact's marketing consent. */
export async function setContactOptIn(
  shop: string,
  waId: string,
  optIn: boolean,
  source = "manual",
) {
  return db.contact.updateMany({
    where: { shop, waId },
    data: {
      optIn,
      // Withdrawing consent is an explicit "unsubscribed" (distinct from a
      // contact who was never asked, which stays "none").
      consentStatus: optIn ? "subscribed" : "unsubscribed",
      optInSource: optIn ? source : null,
      optInAt: optIn ? new Date() : null,
    },
  });
}

/** Marks a conversation resolved (closed) and clears its unread flag. */
export async function resolveConversation(shop: string, conversationId: string) {
  return db.conversation.updateMany({
    where: { shop, id: conversationId },
    data: { status: "closed", unread: false },
  });
}

/**
 * Enriches a Contact from Shopify: matches the WhatsApp number to a Shopify
 * customer (by phone) and stores their name, order count, and customer id, so
 * the Inbox shows real context. Best-effort — needs Protected Customer Data
 * Access; silently no-ops if it's not granted or there's no match.
 * Uses `unauthenticated.admin` so it works outside a request (e.g. webhooks).
 */
export async function enrichContactFromShopify(
  shop: string,
  waId: string,
): Promise<void> {
  try {
    const { admin } = await unauthenticated.admin(shop);
    const phone = `+${waId}`;
    const resp = await admin.graphql(
      `#graphql
      query MatchCustomer($q: String!) {
        customers(first: 1, query: $q) {
          edges { node { id firstName lastName numberOfOrders } }
        }
      }`,
      { variables: { q: `phone:${phone}` } },
    );
    const body = (await resp.json()) as {
      data?: {
        customers?: {
          edges?: Array<{
            node: {
              id: string;
              firstName?: string | null;
              lastName?: string | null;
              numberOfOrders?: string | null;
            };
          }>;
        };
      };
    };
    const node = body.data?.customers?.edges?.[0]?.node;
    if (!node) return;
    const name = [node.firstName, node.lastName].filter(Boolean).join(" ");
    await db.contact.updateMany({
      where: { shop, waId },
      data: {
        name: name || undefined,
        shopifyCustomerId: node.id,
        ordersCount: Number(node.numberOfOrders ?? 0),
      },
    });
  } catch {
    // Protected data not granted, no match, or transient — never block on it.
  }
}

/** Updates a message's delivery status from a status webhook (by wamid). */
export async function updateMessageStatus(
  shop: string,
  waMessageId: string | undefined,
  status: string,
): Promise<void> {
  if (!waMessageId) return;
  await db.message.updateMany({
    where: { shop, waMessageId },
    data: { status },
  });
}

/** Returns the contact's waId for a conversation (the recipient to send to). */
export async function getConversationRecipient(
  shop: string,
  conversationId: string,
): Promise<string | null> {
  const c = await db.conversation.findFirst({
    where: { shop, id: conversationId },
    include: { contact: true },
  });
  return c?.contact.waId ?? null;
}

// ---- helpers ---------------------------------------------------------------

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? (v.filter((x) => typeof x === "string") as string[]) : [];
}

function isWindowOpen(expiresAt: Date | null): boolean {
  return expiresAt ? expiresAt.getTime() > Date.now() : false;
}

function windowRemainingLabel(expiresAt: Date): string {
  const ms = expiresAt.getTime() - Date.now();
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `${h}h ${m}m`;
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatMonthYear(d: Date): string {
  return d.toLocaleDateString([], { month: "short", year: "numeric" });
}

function relativeTime(d: Date): string {
  const ms = Date.now() - d.getTime();
  const m = Math.floor(ms / 60_000);
  if (m < 1) return "now";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr`;
  const days = Math.floor(h / 24);
  return `${days}d`;
}
