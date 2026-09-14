import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import {
  enrichContactFromShopify,
  recordInbound,
  resolveShopByPhoneNumberId,
  updateMessageStatus,
} from "../lib/conversation.server";

/**
 * Meta WhatsApp Cloud API webhook (public — called by Meta, not Shopify).
 *  - GET: subscription verification (echo hub.challenge when the verify token matches).
 *  - POST: inbound messages + status updates → persisted so the Inbox is two-way.
 * Configure the callback URL to /webhooks/whatsapp and subscribe the "messages"
 * field in the Meta app's WhatsApp configuration.
 */
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

  if (mode === "subscribe" && expected && token === expected) {
    return new Response(challenge ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const raw = await request.text();
  let payload: WebhookPayload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("bad request", { status: 400 });
  }

  try {
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value ?? {};
        const shop = await resolveShopByPhoneNumberId(value.metadata?.phone_number_id);
        if (!shop) continue;

        // Map wa_id -> profile name from the contacts block.
        const names: Record<string, string> = {};
        for (const c of value.contacts ?? []) {
          if (c.wa_id) names[c.wa_id] = c.profile?.name ?? "";
        }

        for (const m of value.messages ?? []) {
          await recordInbound(shop, {
            waId: m.from,
            name: names[m.from] || null,
            text: extractText(m),
            waMessageId: m.id,
            type: m.type,
          });
          // Best-effort: match to a Shopify customer for name + order context.
          await enrichContactFromShopify(shop, m.from);
        }

        for (const s of value.statuses ?? []) {
          if (s.status) await updateMessageStatus(shop, s.id, s.status);
        }
      }
    }
  } catch (err) {
    // Log but still 200 — Meta retries aggressively on non-2xx.
    console.error("[wa webhook] processing error", err);
  }

  return new Response("ok", { status: 200 });
};

function extractText(m: IncomingMessage): string | null {
  if (m.type === "text") return m.text?.body ?? null;
  if (m.type === "button") return m.button?.text ?? null;
  if (m.type === "interactive") {
    return (
      m.interactive?.button_reply?.title ??
      m.interactive?.list_reply?.title ??
      null
    );
  }
  return null; // media types fall back to "[image]" etc. in recordInbound
}

// ---- payload shapes (only the bits we use) --------------------------------

type WebhookPayload = {
  entry?: Array<{ changes?: Array<{ value?: ChangeValue }> }>;
};

type ChangeValue = {
  metadata?: { phone_number_id?: string };
  contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
  messages?: IncomingMessage[];
  statuses?: Array<{ id?: string; status?: string }>;
};

type IncomingMessage = {
  from: string;
  id: string;
  type: string;
  text?: { body?: string };
  button?: { text?: string };
  interactive?: {
    button_reply?: { title?: string };
    list_reply?: { title?: string };
  };
};
