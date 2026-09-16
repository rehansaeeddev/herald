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
    header,
  }: {
    to: string;
    template?: string;
    language?: string;
    variables?: string[];
    buttons?: TemplateButtonParam[];
    header?: { type: "text" | "image" | "video" | "document"; value: string };
  },
): Promise<SendResult> {
  const secret = await getConnectionSecret(shop);
  if (!secret) return { ok: false, error: "WhatsApp isn't connected for this store." };
  const components: Record<string, unknown>[] = [];
  if (header) {
    // Header must precede body. Text headers take a text param; media headers
    // take a link.
    const parameter =
      header.type === "text"
        ? { type: "text", text: header.value }
        : { type: header.type, [header.type]: { link: header.value } };
    components.push({ type: "header", parameters: [parameter] });
  }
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

/** MIME → the WhatsApp message media kind. */
export function mediaKind(mime: string): "image" | "video" | "audio" | "document" {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "document";
}

/** Upload a file to Meta and get a reusable media id. */
export async function uploadMedia(
  shop: string,
  input: { data: ArrayBuffer; mime: string; filename: string },
): Promise<{ ok: true; mediaId: string } | { ok: false; error: string }> {
  const secret = await getConnectionSecret(shop);
  if (!secret?.token || !secret.phoneNumberId) {
    return { ok: false, error: "WhatsApp isn't connected." };
  }
  try {
    const fd = new FormData();
    fd.append("messaging_product", "whatsapp");
    fd.append("type", input.mime);
    fd.append("file", new Blob([input.data], { type: input.mime }), input.filename);
    const res = await fetch(
      `https://graph.facebook.com/${GRAPH_VERSION}/${secret.phoneNumberId}/media`,
      { method: "POST", headers: { Authorization: `Bearer ${secret.token}` }, body: fd },
    );
    const data = (await res.json()) as { id?: string; error?: { message?: string } };
    if (!res.ok || !data.id) return { ok: false, error: data?.error?.message ?? "Upload failed." };
    return { ok: true, mediaId: data.id };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/** Send a media message (only delivers inside the 24-hour window, like text). */
export async function sendMediaMessage(
  shop: string,
  input: {
    to: string;
    mediaId: string;
    kind: "image" | "video" | "audio" | "document";
    caption?: string;
    filename?: string;
  },
): Promise<SendResult> {
  const secret = await getConnectionSecret(shop);
  if (!secret) return { ok: false, error: "WhatsApp isn't connected for this store." };
  const media: Record<string, string> = { id: input.mediaId };
  if (input.caption && input.kind !== "audio") media.caption = input.caption;
  if (input.kind === "document" && input.filename) media.filename = input.filename;
  return postMessage(secret, {
    to: normalizeRecipient(input.to),
    type: input.kind,
    [input.kind]: media,
  });
}

/**
 * Fetch an inbound media file from Meta by its media id. Two hops: resolve the
 * temporary media URL, then download the bytes (both need the access token). The
 * URL is short-lived and the file is auth-gated, so we proxy it rather than ever
 * exposing it to the browser. Returns raw bytes + MIME, or null on any failure.
 */
export async function fetchMediaBytes(
  shop: string,
  mediaId: string,
): Promise<{ data: ArrayBuffer; mime: string } | null> {
  const secret = await getConnectionSecret(shop);
  if (!secret?.token) return null;
  try {
    const metaRes = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${mediaId}`, {
      headers: { Authorization: `Bearer ${secret.token}` },
    });
    if (!metaRes.ok) return null;
    const meta = (await metaRes.json()) as { url?: string; mime_type?: string };
    if (!meta.url) return null;
    const fileRes = await fetch(meta.url, {
      headers: { Authorization: `Bearer ${secret.token}` },
    });
    if (!fileRes.ok) return null;
    return {
      data: await fileRes.arrayBuffer(),
      mime: meta.mime_type ?? fileRes.headers.get("content-type") ?? "application/octet-stream",
    };
  } catch (err) {
    console.error("[wa media] fetch failed", err);
    return null;
  }
}
