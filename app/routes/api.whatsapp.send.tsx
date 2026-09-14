import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { sendTemplateMessage, sendTextMessage } from "../lib/whatsapp.server";
import db from "../db.server";

/**
 * Sends a WhatsApp message via the Cloud API.
 *  - intent "send_test": a template (default hello_world) — used to prove the
 *    connection works with no open service window.
 *  - intent "send_text": free-form text (only delivers inside the 24h window).
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const to = String(form.get("to") ?? "").trim();

  if (!to) return { ok: false, error: "Enter a recipient WhatsApp number." };

  let result;
  if (intent === "send_text") {
    const body = String(form.get("body") ?? "").trim();
    if (!body) return { ok: false, error: "Type a message first." };
    result = await sendTextMessage(shop, { to, body });
  } else {
    // Default: a template test send.
    const template = String(form.get("template") ?? "hello_world");
    const language = String(form.get("language") ?? "en_US");
    result = await sendTemplateMessage(shop, { to, template, language });
  }

  await logEvent(
    shop,
    result.ok ? "success" : "attention",
    result.ok
      ? `Test message sent to ${to}`
      : `Send to ${to} failed: ${result.error}`,
  );
  return result;
};

async function logEvent(shop: string, tone: string, text: string) {
  try {
    await db.activityEvent.create({ data: { shop, category: "message", tone, text } });
  } catch {
    // Best-effort; never block the send on logging.
  }
}
