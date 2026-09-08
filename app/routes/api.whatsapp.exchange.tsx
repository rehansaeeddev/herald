import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";

/**
 * Receives the result of the Embedded Signup flow (an authorization `code` plus
 * the phone_number_id / waba_id captured from the popup) OR a manual credential
 * submission, and connects the merchant's WhatsApp account.
 *
 * Phase 2 wiring (documented, not yet active):
 *  - embedded_signup: exchange `code` at
 *      GET https://graph.facebook.com/v23.0/oauth/access_token
 *        ?client_id=META_APP_ID&client_secret=META_APP_SECRET&code=<code>
 *    → returns a token; then subscribe the WABA to our webhook and register the
 *    phone number. Store { phoneNumberId, wabaId, token(encrypted) } per shop.
 *  - manual: validate the pasted token against the Graph API, then store it.
 *
 * For now we authenticate the shop, log the intent, and return ok so the UI
 * flow is exercised end-to-end without persisting secrets prematurely.
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  if (intent === "embedded_signup") {
    const code = String(form.get("code") ?? "");
    const phoneNumberId = String(form.get("phoneNumberId") ?? "");
    const wabaId = String(form.get("wabaId") ?? "");
    console.log(`[connect] embedded_signup for ${session.shop}`, {
      hasCode: Boolean(code),
      phoneNumberId,
      wabaId,
    });
    // TODO(phase2): exchange code → token, encrypt, persist, subscribe webhook.
    return { ok: true, method: "embedded_signup", phoneNumberId, wabaId };
  }

  if (intent === "manual") {
    const phoneNumberId = String(form.get("phoneNumberId") ?? "");
    const wabaId = String(form.get("wabaId") ?? "");
    const hasToken = Boolean(form.get("accessToken"));
    console.log(`[connect] manual for ${session.shop}`, {
      phoneNumberId,
      wabaId,
      hasToken,
    });
    // TODO(phase2): validate token via Graph API, encrypt, persist.
    return { ok: true, method: "manual", phoneNumberId, wabaId };
  }

  return { ok: false, error: "Unknown intent" };
};
