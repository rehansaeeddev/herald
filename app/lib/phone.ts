/**
 * Phone-number normalization → a canonical WhatsApp id (E.164 digits, no "+").
 *
 * WhatsApp/Meta always give us numbers in canonical form (country code, no "+",
 * no leading 0 — e.g. "923063810203"). But merchants type numbers by hand in
 * local formats ("0306 381 0203", "+92 306…"), and without normalizing them the
 * same person becomes two contacts and the country lookup fails. We normalize at
 * every point a waId is created so the Contact model has one canonical key.
 *
 * Default country: numbers in national format (leading "0") need a country code
 * added. We can't always know it, so it's configurable via
 * HERALD_DEFAULT_COUNTRY_CODE and falls back to "92" (Pakistan) for now — this
 * should eventually come from the shop's own country/settings.
 */

export function defaultCountryCode(): string {
  return process.env.HERALD_DEFAULT_COUNTRY_CODE || "92";
}

/**
 * Turns any user-entered phone string into canonical waId digits.
 *  "+92 306 381 0203" → "923063810203"
 *  "0306 381 0203"    → "923063810203"  (leading 0 → default country code)
 *  "00 92 306…"       → "92306…"        (00 international prefix stripped)
 *  "923063810203"     → "923063810203"  (already canonical)
 *
 * Caveat: a bare local number with no "+", no "0" and no country code (e.g.
 * "3063810203") is ambiguous — we return its digits unchanged rather than guess.
 */
export function normalizeWaId(raw: string, countryCode = defaultCountryCode()): string {
  const hadPlus = (raw || "").trim().startsWith("+");
  let digits = (raw || "").replace(/[^\d]/g, "");
  if (!digits) return "";

  if (hadPlus) return digits; // "+CC…" — already includes the country code
  if (digits.startsWith("00")) return digits.slice(2); // "00" intl dialing prefix
  if (digits.startsWith("0")) return countryCode + digits.slice(1); // national → intl

  return digits; // no "+"/"0": assume it already carries a country code
}
