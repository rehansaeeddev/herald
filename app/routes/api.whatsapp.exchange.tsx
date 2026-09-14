import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { saveEmbeddedConnection } from "../lib/connection.server";
import db from "../db.server";

/**
 * Connects a merchant's WhatsApp account via the Embedded Signup popup and
 * persists it (token encrypted). The browser gives us an authorization `code`;
 * the token exchange runs server-side with META_APP_SECRET.
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  try {
    if (intent === "embedded_signup") {
      const code = String(form.get("code") ?? "");
      const phoneNumberId = String(form.get("phoneNumberId") ?? "") || undefined;
      const wabaId = String(form.get("wabaId") ?? "") || undefined;
      // Coexistence (Business-app onboarding) returns only a waba_id — the number
      // is already registered, so we resolve its phone_number_id from the WABA.
      const coexistence = String(form.get("coexistence") ?? "") === "1";

      const token = await exchangeCodeForToken(code);
      if (token) {
        let resolvedPhoneId = phoneNumberId;
        if (!resolvedPhoneId && wabaId) {
          resolvedPhoneId = await fetchFirstPhoneNumberId(wabaId, token.accessToken);
        }
        await saveEmbeddedConnection(shop, {
          phoneNumberId: resolvedPhoneId,
          wabaId,
          accessToken: token.accessToken,
          tokenExpiresAt: token.expiresAt,
          connectedVia: coexistence ? "coexistence" : "embedded_signup",
        });
        await logEvent(
          shop,
          "system",
          "success",
          coexistence
            ? "WhatsApp connected via coexistence (Business app)"
            : "WhatsApp connected via Embedded Signup",
        );
        return { ok: true, method: coexistence ? "coexistence" : "embedded_signup" };
      }

      // No app secret yet (pre-approval) — record ids so the UI advances.
      await logEvent(
        shop,
        "system",
        "attention",
        "Embedded Signup returned, token exchange pending Tech Provider approval",
      );
      return {
        ok: true,
        method: "embedded_signup",
        pendingExchange: true,
        phoneNumberId,
        wabaId,
      };
    }

    return { ok: false, error: "Unknown intent" };
  } catch (err) {
    console.error("[connect] error", err);
    return { ok: false, error: "Something went wrong saving the connection." };
  }
};

/**
 * Exchanges the Embedded Signup authorization code for a business integration
 * token. Returns null when META_APP_SECRET isn't configured (pre-approval).
 */
async function exchangeCodeForToken(
  code: string,
): Promise<{ accessToken: string; expiresAt: Date } | null> {
  const appId = process.env.META_APP_ID;
  const appSecret = process.env.META_APP_SECRET;
  if (!code || !appId || !appSecret) return null;

  const url = new URL("https://graph.facebook.com/v23.0/oauth/access_token");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("code", code);

  const res = await fetch(url.toString());
  if (!res.ok) {
    console.error("[connect] token exchange failed", await res.text());
    return null;
  }
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) return null;
  const expiresAt = new Date(Date.now() + (data.expires_in ?? 60 * 24 * 3600) * 1000);
  return { accessToken: data.access_token, expiresAt };
}

/**
 * Looks up the first registered phone number id on a WABA. Used for coexistence,
 * where the Embedded Signup popup returns only a waba_id (the number is already
 * registered on the Business app). Best-effort: returns undefined on any error.
 */
async function fetchFirstPhoneNumberId(
  wabaId: string,
  accessToken: string,
): Promise<string | undefined> {
  try {
    const url = new URL(`https://graph.facebook.com/v23.0/${wabaId}/phone_numbers`);
    url.searchParams.set("fields", "id,display_phone_number");
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      console.error("[connect] phone_numbers lookup failed", await res.text());
      return undefined;
    }
    const body = (await res.json()) as { data?: Array<{ id?: string }> };
    return body.data?.[0]?.id;
  } catch (err) {
    console.error("[connect] phone_numbers lookup error", err);
    return undefined;
  }
}

async function logEvent(
  shop: string,
  category: string,
  tone: string,
  text: string,
) {
  try {
    await db.activityEvent.create({ data: { shop, category, tone, text } });
  } catch {
    // Activity logging is best-effort; never block the connect on it.
  }
}
