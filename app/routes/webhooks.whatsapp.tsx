import crypto from "node:crypto";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import {
  enrichContactFromShopify,
  recordInbound,
  resolveShopByPhoneNumberId,
  updateMessageStatus,
} from "../lib/conversation.server";
import { applyCodReply } from "../lib/orders.server";

/**
 * Verifies Meta's X-Hub-Signature-256 over the raw request body using the app
 * secret. Meta HMAC-SHA256s the exact payload bytes; a mismatch means the POST
 * didn't come from Meta (or was tampered with) and must be rejected.
 */
function verifyMetaSignature(
  raw: string,
  header: string | null,
  secret: string,
): boolean {
  if (!header) return false;
  const expected =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(raw, "utf8").digest("hex");
  const got = Buffer.from(header);
  const want = Buffer.from(expected);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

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

  // Reject forged webhooks. Enforced whenever the app secret is configured;
  // if it's missing (local dev without a secret) we log and skip so testing
  // isn't blocked — set META_APP_SECRET in every real environment.
  const secret = process.env.META_APP_SECRET;
  if (secret) {
    const sig = request.headers.get("x-hub-signature-256");
    if (!verifyMetaSignature(raw, sig, secret)) {
      console.warn("[wa webhook] rejected: invalid X-Hub-Signature-256");
      return new Response("invalid signature", { status: 403 });
    }
  } else {
    console.warn(
      "[wa webhook] META_APP_SECRET not set — skipping signature verification",
    );
  }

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
          const text = extractText(m);
          const media = extractMedia(m);
          await recordInbound(shop, {
            waId: m.from,
            name: names[m.from] || null,
            text,
            waMessageId: m.id,
            type: m.type,
            mediaId: media?.id ?? null,
            mediaMime: media?.mime ?? null,
          });
          // Best-effort: match to a Shopify customer for name + order context.
          await enrichContactFromShopify(shop, m.from);
          // COD confirmation: a "yes/no" reply resolves a pending COD order.
          await applyCodReply(shop, m.from, text);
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

/** Pull the media id + mime from an inbound media message. */
function extractMedia(m: IncomingMessage): { id: string; mime?: string } | null {
  const media = m.image ?? m.document ?? m.audio ?? m.video ?? m.sticker;
  if (media?.id) return { id: media.id, mime: media.mime_type };
  return null;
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

type MediaObject = { id?: string; mime_type?: string; filename?: string };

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
  image?: MediaObject;
  document?: MediaObject;
  audio?: MediaObject;
  video?: MediaObject;
  sticker?: MediaObject;
};
