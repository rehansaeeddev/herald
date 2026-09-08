import crypto from "node:crypto";

/**
 * AES-256-GCM encryption for secrets at rest (the WhatsApp access token).
 * The key comes from HERALD_ENCRYPTION_KEY (32 bytes, base64). Never commit it.
 *
 * Stored format: "<iv>:<authTag>:<ciphertext>", each part base64. GCM gives us
 * authenticated encryption, so tampering with the stored value fails decryption
 * loudly instead of returning garbage.
 */
const ALGO = "aes-256-gcm";

function getKey(): Buffer {
  const raw = process.env.HERALD_ENCRYPTION_KEY;
  if (!raw) {
    throw new Error(
      "HERALD_ENCRYPTION_KEY is not set. Generate one: node -e \"console.log(require('crypto').randomBytes(32).toString('base64'))\"",
    );
  }
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new Error("HERALD_ENCRYPTION_KEY must decode to exactly 32 bytes (base64).");
  }
  return key;
}

export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

export function decryptSecret(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(":");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Malformed encrypted payload.");
  }
  const decipher = crypto.createDecipheriv(ALGO, getKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/** True when the encryption key is configured — lets callers degrade gracefully. */
export function encryptionAvailable(): boolean {
  try {
    getKey();
    return true;
  } catch {
    return false;
  }
}
