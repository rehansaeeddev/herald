import db from "../db.server";
import { normalizeWaId } from "./phone";

/**
 * Read helpers for the Contacts page. Returns display-ready rows plus the four
 * headline metrics (All / Subscribed / Unsubscribed / No consent). Everything
 * comes from the Contact model — orders/spend are only accurate once a contact
 * has been enriched from Shopify (needs the customer/read_orders scope), so they
 * read 0 until then and the UI shows that honestly rather than faking numbers.
 */

export type ConsentStatus = "subscribed" | "unsubscribed" | "none";

export type ContactRow = {
  id: string;
  waId: string;
  name: string;
  phone: string;
  consent: ConsentStatus;
  consentSource: string | null; // human label, e.g. "at checkout"
  country: string;
  ordersCount: number;
  totalSpendCents: number;
  lastMessage: string; // relative, e.g. "2h ago"
  lastMessageAt: number | null; // epoch ms, for client-side sort
  tags: string[];
  shopifyCustomerId: string | null;
};

export type ContactMetrics = {
  all: number;
  subscribed: number;
  unsubscribed: number;
  none: number;
  optInRate: number; // whole-number percent of All
};

/**
 * Legacy rows created before the consentStatus column existed default to "none"
 * even if they were opted in. Fall back to the boolean so those still read
 * correctly; new writes always set consentStatus explicitly.
 */
function resolveConsent(c: { consentStatus: string; optIn: boolean }): ConsentStatus {
  if (c.consentStatus === "subscribed" || c.consentStatus === "unsubscribed") {
    return c.consentStatus;
  }
  return c.optIn ? "subscribed" : "none";
}

/** Where the opt-in came from → the sub-line shown under the consent badge. */
function consentSourceLabel(source: string | null): string | null {
  switch (source) {
    case "checkout":
      return "at checkout";
    case "chat":
      return "via chat widget";
    case "import":
      return "by import";
    case "manual":
      return "added manually";
    default:
      return source;
  }
}

/**
 * Country by dial code, longest-prefix match. Approximate: it's the *phone's*
 * country, not a verified billing address (that needs the Shopify customer
 * scope). +1 is reported as United States (shared with Canada under NANP).
 */
const DIAL_CODES: Record<string, string> = {
  "1": "United States",
  "44": "United Kingdom",
  "91": "India",
  "92": "Pakistan",
  "971": "United Arab Emirates",
  "49": "Germany",
  "55": "Brazil",
  "33": "France",
  "34": "Spain",
  "39": "Italy",
  "31": "Netherlands",
  "61": "Australia",
  "64": "New Zealand",
  "81": "Japan",
  "82": "South Korea",
  "86": "China",
  "852": "Hong Kong",
  "65": "Singapore",
  "60": "Malaysia",
  "62": "Indonesia",
  "63": "Philippines",
  "66": "Thailand",
  "84": "Vietnam",
  "880": "Bangladesh",
  "94": "Sri Lanka",
  "977": "Nepal",
  "20": "Egypt",
  "27": "South Africa",
  "234": "Nigeria",
  "254": "Kenya",
  "966": "Saudi Arabia",
  "90": "Turkey",
  "972": "Israel",
  "98": "Iran",
  "7": "Russia",
  "52": "Mexico",
  "54": "Argentina",
  "57": "Colombia",
  "56": "Chile",
  "351": "Portugal",
  "353": "Ireland",
  "48": "Poland",
  "46": "Sweden",
  "47": "Norway",
  "45": "Denmark",
  "358": "Finland",
  "41": "Switzerland",
  "43": "Austria",
  "32": "Belgium",
  "30": "Greece",
};

function countryFromPhone(phone: string | null, waId: string): string {
  const digits = (phone ?? waId ?? "").replace(/[^\d]/g, "");
  if (!digits) return "—";
  for (let len = 4; len >= 1; len--) {
    const prefix = digits.slice(0, len);
    if (DIAL_CODES[prefix]) return DIAL_CODES[prefix];
  }
  return "Unknown";
}

/** Compact relative time: "just now", "5m ago", "2h ago", "3d ago", or a date. */
function relativeTime(date: Date | null): string {
  if (!date) return "—";
  const diffMs = Date.now() - date.getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export async function listContacts(
  shop: string,
): Promise<{ rows: ContactRow[]; metrics: ContactMetrics }> {
  const contacts = await db.contact.findMany({
    where: { shop },
    orderBy: { lastMessageAt: "desc" },
  });

  const rows: ContactRow[] = contacts.map((c) => {
    const consent = resolveConsent(c);
    return {
      id: c.id,
      waId: c.waId,
      name: c.name || c.phone || c.waId,
      phone: c.phone || `+${c.waId}`,
      consent,
      consentSource: consent === "subscribed" ? consentSourceLabel(c.optInSource) : null,
      country: countryFromPhone(c.phone, c.waId),
      ordersCount: c.ordersCount,
      totalSpendCents: c.totalSpendCents,
      lastMessage: relativeTime(c.lastMessageAt),
      lastMessageAt: c.lastMessageAt ? c.lastMessageAt.getTime() : null,
      tags: Array.isArray(c.tags) ? (c.tags as string[]) : [],
      shopifyCustomerId: c.shopifyCustomerId,
    };
  });

  const subscribed = rows.filter((r) => r.consent === "subscribed").length;
  const unsubscribed = rows.filter((r) => r.consent === "unsubscribed").length;
  const none = rows.filter((r) => r.consent === "none").length;
  const all = rows.length;

  return {
    rows,
    metrics: {
      all,
      subscribed,
      unsubscribed,
      none,
      optInRate: all ? Math.round((subscribed / all) * 100) : 0,
    },
  };
}

export type ImportRecord = {
  name?: string;
  phone: string;
  email?: string;
  tags?: string[];
};

export type ImportResult = {
  added: number;
  updated: number;
  skipped: number;
};

/**
 * Upserts imported contacts. Consent is NEVER set here — every imported contact
 * stays at consentStatus "none" (optIn false) because a bulk import can't prove
 * opt-in under WhatsApp Commerce Policy. Phones are normalized to a canonical
 * waId; rows with an unusable number are skipped.
 */
export async function importContacts(
  shop: string,
  records: ImportRecord[],
): Promise<ImportResult> {
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const rec of records) {
    const waId = normalizeWaId(rec.phone);
    if (!waId || waId.length < 8) {
      skipped++;
      continue;
    }
    const existing = await db.contact.findUnique({
      where: { shop_waId: { shop, waId } },
    });
    const tags = rec.tags && rec.tags.length ? rec.tags : undefined;
    await db.contact.upsert({
      where: { shop_waId: { shop, waId } },
      update: {
        name: rec.name || undefined,
        email: rec.email || undefined,
        phone: rec.phone || undefined,
        tags,
        // Consent intentionally untouched on import.
      },
      create: {
        shop,
        waId,
        name: rec.name || null,
        email: rec.email || null,
        phone: rec.phone || null,
        tags,
        // consentStatus defaults to "none", optIn to false.
      },
    });
    if (existing) updated++;
    else added++;
  }

  return { added, updated, skipped };
}

/** Bulk consent change from the Contacts table (writes both fields in sync). */
export async function setContactsConsent(
  shop: string,
  ids: string[],
  consent: ConsentStatus,
) {
  if (ids.length === 0) return;
  return db.contact.updateMany({
    where: { shop, id: { in: ids } },
    data: {
      consentStatus: consent,
      optIn: consent === "subscribed",
      optInAt: consent === "subscribed" ? new Date() : null,
      optInSource: consent === "subscribed" ? "manual" : null,
    },
  });
}
