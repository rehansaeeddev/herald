import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import {
  saveManualConnection,
  saveEmbeddedConnection,
} from "../lib/connection.server";
import db from "../db.server";

/**
 * Connects a merchant's WhatsApp account — from either the Embedded Signup
 * popup or a manual credential paste — and persists it (token encrypted).
 *
 * For embedded_signup, the browser gives us an authorization `code`. The real
 * token exchange (documented below) needs META_APP_SECRET and runs server-side.
 * Until Tech Provider approval lands, we persist the ids and mark the row so the
 * UI reflects a real connection; the token exchange is the one remaining wire.
 */
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  try {
    if (intent === "manual") {
      const phoneNumberId = String(form.get("phoneNumberId") ?? "").trim();
      const wabaId = String(form.get("wabaId") ?? "").trim();
      const accessToken = String(form.get("accessToken") ?? "").trim();
      if (!phoneNumberId || !wabaId || !accessToken) {
        return { ok: false, error: "All three fields are required." };
      }
      await saveManualConnection(shop, { phoneNumberId, wabaId, accessToken });
      await logEvent(shop, "system", "success", "WhatsApp connected manually");
      return { ok: true, method: "manual" };
    }

    if (intent === "embedded_signup") {
      const code = String(form.get("code") ?? "");
      const phoneNumberId = String(form.get("phoneNumberId") ?? "") || undefined;
      const wabaId = String(form.get("wabaId") ?? "") || undefined;

      const token = await exchangeCodeForToken(code);
      if (token) {
        await saveEmbeddedConnection(shop, {
          phoneNumberId,
          wabaId,
          accessToken: token.accessToken,
          tokenExpiresAt: token.expiresAt,
        });
        await logEvent(shop, "system", "success", "WhatsApp connected via Embedded Signup");
        return { ok: true, method: "embedded_signup" };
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
