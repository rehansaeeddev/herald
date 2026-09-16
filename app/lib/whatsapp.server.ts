import { getConnectionSecret } from "./connection.server";

/**
 * Thin WhatsApp Cloud API sender. Reads the shop's connection (decrypting the
 * token server-side) and posts to the Graph messages endpoint.
 *
 * Two send modes, matching WhatsApp's rules:
 *  - sendTemplateMessage: a pre-approved template. The ONLY thing that delivers
 *    when there's no open 24-hour service window (e.g. a first message).
 *  - sendTextMessage: free-form text. Only delivers INSIDE the 24-hour window
 *    after the customer last messaged you; otherwise Meta rejects it.
 */

const GRAPH_VERSION = "v23.0";

export type SendResult =
  | { ok: true; messageId?: string }
  | { ok: false; error: string };

type Secret = { phoneNumberId: string | null; token: string | null };

async function postMessage(secret: Secret, payload: object): Promise<SendResult> {
  if (!secret.token || !secret.phoneNumberId) {
    return { ok: false, error: "WhatsApp isn't connected for this store." };
  }
  try {
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${secret.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ messaging_product: "whatsapp", ...payload }),
      },
    );
    const data = (await res.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      return { ok: false, error: data?.error?.message ?? "Send failed." };
    }
    return { ok: true, messageId: data?.messages?.[0]?.id };
  } catch (err) {
    console.error("[whatsapp] send error", err);
    return { ok: false, error: "Couldn't reach WhatsApp. Try again." };
  }
}

/**
 * Sends a pre-approved template (works with no open service window).
 * `variables` are the positional body parameters ({{1}}, {{2}}, …) in order;
 * omit for a template with no variables (e.g. hello_world).
 */
export type TemplateButtonParam = {
  subType: string; // "copy_code" | "url" | "quick_reply"
  index: string; // "0", "1", … matching the template's button order
  parameters: unknown[];
};

export async function sendTemplateMessage(
  shop: string,
  {
    to,
    template = "hello_world",
    language = "en_US",
    variables = [],
    buttons = [],
  }: {
    to: string;
    template?: string;
    language?: string;
    variables?: string[];
    buttons?: TemplateButtonParam[];
  },
): Promise<SendResult> {
  const secret = await getConnectionSecret(shop);
  if (!secret) return { ok: false, error: "WhatsApp isn't connected for this store." };
  const components: Record<string, unknown>[] = [];
  if (variables.length) {
    components.push({
      type: "body",
      parameters: variables.map((text) => ({ type: "text", text })),
    });
  }
  for (const b of buttons) {
    components.push({
      type: "button",
      sub_type: b.subType,
      index: b.index,
      parameters: b.parameters,
    });
  }
  return postMessage(secret, {
    to: normalizeRecipient(to),
    type: "template",
    template: {
      name: template,
      language: { code: language },
      ...(components.length ? { components } : {}),
    },
  });
}

/** Sends free-form text (only delivers inside the 24-hour service window). */
export async function sendTextMessage(
  shop: string,
  { to, body }: { to: string; body: string },
): Promise<SendResult> {
  const secret = await getConnectionSecret(shop);
  if (!secret) return { ok: false, error: "WhatsApp isn't connected for this store." };
  return postMessage(secret, {
    to: normalizeRecipient(to),
    type: "text",
    text: { body, preview_url: false },
  });
}

/**
 * Sends a read receipt for an inbound message (turns the customer's ticks blue).
 * Best-effort — a failure here never blocks marking the thread read locally.
 */
export async function markMessageRead(
  shop: string,
  waMessageId: string | null | undefined,
): Promise<SendResult> {
  if (!waMessageId) return { ok: false, error: "No message id." };
  // Skip simulated/injected test ids — Meta doesn't know them and returns
  // "access denied" (131005). Real inbound ids are marked read normally.
  if (waMessageId.includes("TEST")) return { ok: false, error: "Skipped test id." };
  const secret = await getConnectionSecret(shop);
  if (!secret) return { ok: false, error: "Not connected." };
  return postMessage(secret, { status: "read", message_id: waMessageId });
}

/** Meta wants digits only, with country code and no leading + or spaces. */
function normalizeRecipient(raw: string): string {
  return raw.replace(/[^\d]/g, "");
}
