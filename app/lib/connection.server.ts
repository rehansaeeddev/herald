import db from "../db.server";
import { decryptSecret, encryptSecret } from "./crypto.server";

/**
 * Data-access helpers for a shop's WhatsApp connection. The encrypted token
 * never leaves the server — callers get a `hasToken` flag and a masked preview,
 * never the plaintext (except internal senders that need it to call Meta).
 */

export type SafeConnection = {
  status: string;
  connectedVia: string | null;
  phoneNumberId: string | null;
  wabaId: string | null;
  phoneNumber: string | null;
  displayName: string | null;
  businessCategory: string | null;
  timezone: string | null;
  businessDescription: string | null;
  webhookVerifyToken: string | null;
  requireOptIn: boolean;
  allowUtility: boolean;
  allowMarketing: boolean;
  defaultLanguage: string;
  quietHours: string | null;
  signatureVerification: boolean;
  hasToken: boolean;
  tokenExpiresAt: Date | null;
};

/** Reads the connection for a shop, stripping the encrypted token. */
export async function getSafeConnection(shop: string): Promise<SafeConnection | null> {
  const c = await db.whatsAppConnection.findUnique({ where: { shop } });
  if (!c) return null;
  return {
    status: c.status,
    connectedVia: c.connectedVia,
    phoneNumberId: c.phoneNumberId,
    wabaId: c.wabaId,
    phoneNumber: c.phoneNumber,
    displayName: c.displayName,
    businessCategory: c.businessCategory,
    timezone: c.timezone,
    businessDescription: c.businessDescription,
    webhookVerifyToken: c.webhookVerifyToken,
    requireOptIn: c.requireOptIn,
    allowUtility: c.allowUtility,
    allowMarketing: c.allowMarketing,
    defaultLanguage: c.defaultLanguage,
    quietHours: c.quietHours,
    signatureVerification: c.signatureVerification,
    hasToken: Boolean(c.accessTokenEncrypted),
    tokenExpiresAt: c.tokenExpiresAt,
  };
}

/**
 * Server-only: returns the DECRYPTED token + phoneNumberId for making Cloud API
 * calls. Never expose this to a loader/JSON response — use getSafeConnection for
 * anything that reaches the browser.
 */
export async function getConnectionSecret(
  shop: string,
): Promise<{ phoneNumberId: string | null; token: string | null } | null> {
  // Dev override: send via a Herald-app test number so messages deliver without
  // Trade Serve App Review. Set BOTH in .env (never commit them). Remove them to
  // fall back to the real stored connection.
  const devToken = process.env.WHATSAPP_DEV_TOKEN;
  const devPhoneId = process.env.WHATSAPP_DEV_PHONE_NUMBER_ID;
  if (devToken && devPhoneId) {
    return { phoneNumberId: devPhoneId, token: devToken };
  }

  const c = await db.whatsAppConnection.findUnique({ where: { shop } });
  if (!c) return null;
  return {
    phoneNumberId: c.phoneNumberId,
    token: c.accessTokenEncrypted ? decryptSecret(c.accessTokenEncrypted) : null,
  };
}

/** Generates a per-shop webhook verify token (stable once created). */
function makeVerifyToken(shop: string): string {
  const slug = shop.replace(/\.myshopify\.com$/, "").replace(/[^a-z0-9]/gi, "_");
  return `herald_${slug}_${Math.random().toString(36).slice(2, 10)}`;
}

type ManualInput = {
  phoneNumberId: string;
  wabaId: string;
  accessToken: string;
};

/** Saves manually-pasted credentials, encrypting the token. */
export async function saveManualConnection(shop: string, input: ManualInput) {
  const existing = await db.whatsAppConnection.findUnique({ where: { shop } });
  const data = {
    status: "connected",
    connectedVia: "manual",
    phoneNumberId: input.phoneNumberId,
    wabaId: input.wabaId,
    accessTokenEncrypted: encryptSecret(input.accessToken),
    webhookVerifyToken: existing?.webhookVerifyToken ?? makeVerifyToken(shop),
  };
  return db.whatsAppConnection.upsert({
    where: { shop },
    update: data,
    create: { shop, ...data },
  });
}

type EmbeddedInput = {
  phoneNumberId?: string;
  wabaId?: string;
  accessToken: string;
  tokenExpiresAt?: Date;
  /** "coexistence" for Business-app onboarding; defaults to "embedded_signup". */
  connectedVia?: "embedded_signup" | "coexistence";
};

/** Saves the result of a completed Embedded Signup exchange. */
export async function saveEmbeddedConnection(shop: string, input: EmbeddedInput) {
  const existing = await db.whatsAppConnection.findUnique({ where: { shop } });
  const data = {
    status: "connected",
    connectedVia: input.connectedVia ?? "embedded_signup",
    phoneNumberId: input.phoneNumberId ?? existing?.phoneNumberId ?? null,
    wabaId: input.wabaId ?? existing?.wabaId ?? null,
    accessTokenEncrypted: encryptSecret(input.accessToken),
    tokenExpiresAt: input.tokenExpiresAt ?? null,
    webhookVerifyToken: existing?.webhookVerifyToken ?? makeVerifyToken(shop),
  };
  return db.whatsAppConnection.upsert({
    where: { shop },
    update: data,
    create: { shop, ...data },
  });
}

/** Updates a single profile/settings field (never the token). */
export async function updateConnectionField(
  shop: string,
  field: string,
  value: string | boolean,
) {
  const allowed = new Set([
    "phoneNumberId",
    "wabaId",
    "phoneNumber",
    "displayName",
    "businessCategory",
    "timezone",
    "businessDescription",
    "webhookVerifyToken",
    "requireOptIn",
    "allowUtility",
    "allowMarketing",
    "defaultLanguage",
    "quietHours",
    "signatureVerification",
  ]);
  if (!allowed.has(field)) {
    throw new Error(`Field "${field}" is not updatable here.`);
  }
  return db.whatsAppConnection.upsert({
    where: { shop },
    update: { [field]: value },
    create: {
      shop,
      webhookVerifyToken: makeVerifyToken(shop),
      [field]: value,
    },
  });
}

/** Clears the connection (disconnect). Keeps the row but wipes credentials. */
export async function disconnect(shop: string) {
  return db.whatsAppConnection.updateMany({
    where: { shop },
    data: {
      status: "disconnected",
      accessTokenEncrypted: null,
      tokenExpiresAt: null,
    },
  });
}
