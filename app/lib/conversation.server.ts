import db from "../db.server";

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
  status: string;
  time: string;
};

export type ConversationThread = {
  id: string;
  name: string;
  waId: string;
  phone: string | null;
  ordersCount: number;
  tags: string[];
  shopifyCustomerId: string | null;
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
    ordersCount: c.contact.ordersCount,
    tags: asStringArray(c.contact.tags),
    shopifyCustomerId: c.contact.shopifyCustomerId,
    windowOpen,
    windowLabel: windowOpen ? windowRemainingLabel(c.windowExpiresAt!) : null,
    messages: c.messages.map((m) => ({
      id: m.id,
      direction: m.direction,
      fromBot: m.fromBot,
      type: m.type,
      body: m.body,
      templateName: m.templateName,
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
  const contact = await db.contact.upsert({
    where: { shop_waId: { shop, waId: input.waId } },
    update: {
      name: input.name ?? undefined,
      phone: input.phone ?? undefined,
      email: input.email ?? undefined,
      shopifyCustomerId: input.shopifyCustomerId ?? undefined,
      ordersCount: input.ordersCount ?? undefined,
      optIn: true,
      optInSource: "manual",
      optInAt: new Date(),
    },
    create: {
      shop,
      waId: input.waId,
      name: input.name ?? null,
      phone: input.phone ?? null,
      email: input.email ?? null,
      shopifyCustomerId: input.shopifyCustomerId ?? null,
      ordersCount: input.ordersCount ?? 0,
      optIn: true,
      optInSource: "manual",
      optInAt: new Date(),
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
  },
): Promise<void> {
  const preview =
    input.body?.trim() ||
    (input.templateName ? `Template: ${input.templateName}` : "Message");
  await db.message.create({
    data: {
      shop,
      conversationId,
      direction: "outbound",
      type: input.type ?? "text",
      body: input.body ?? null,
      templateName: input.templateName ?? null,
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
