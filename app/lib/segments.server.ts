import type { Prisma } from "@prisma/client";
import db from "../db.server";

/**
 * Segments = reusable, opted-in contact groups for campaigns. Criteria are kept
 * simple and queryable: minimum orders / spend (indexed columns) + an optional
 * tag (filtered in memory, since tags are JSON). Consent is ALWAYS enforced —
 * a segment only ever contains subscribed contacts, so a campaign can't message
 * someone who hasn't opted in.
 */

export type SegmentCriteria = {
  minOrders?: number;
  minSpendCents?: number;
  tag?: string;
};

export type SegmentRow = {
  id: string;
  name: string;
  criteriaLabel: string;
  count: number;
};

function criteriaLabel(c: SegmentCriteria): string {
  const parts = ["Opted-in"];
  if (c.minOrders) parts.push(`${c.minOrders}+ orders`);
  if (c.minSpendCents) parts.push(`spent $${Math.round(c.minSpendCents / 100)}+`);
  if (c.tag) parts.push(`tag: ${c.tag}`);
  return parts.join(" · ");
}

/** Resolve the contacts in a segment (always opted-in). */
export async function resolveSegmentContacts(shop: string, criteria: SegmentCriteria) {
  const where: Prisma.ContactWhereInput = { shop, consentStatus: "subscribed" };
  if (criteria.minOrders) where.ordersCount = { gte: criteria.minOrders };
  if (criteria.minSpendCents) where.totalSpendCents = { gte: criteria.minSpendCents };
  const contacts = await db.contact.findMany({ where });
  if (!criteria.tag) return contacts;
  return contacts.filter(
    (c) => Array.isArray(c.tags) && (c.tags as string[]).includes(criteria.tag as string),
  );
}

export async function countSegmentContacts(shop: string, criteria: SegmentCriteria): Promise<number> {
  const contacts = await resolveSegmentContacts(shop, criteria);
  return contacts.length;
}

/** Segments for a shop, each with a freshly computed member count. */
export async function listSegments(shop: string): Promise<SegmentRow[]> {
  const segments = await db.segment.findMany({ where: { shop }, orderBy: { createdAt: "desc" } });
  const rows: SegmentRow[] = [];
  for (const s of segments) {
    const criteria = (s.criteria ?? {}) as SegmentCriteria;
    rows.push({
      id: s.id,
      name: s.name,
      criteriaLabel: criteriaLabel(criteria),
      count: await countSegmentContacts(shop, criteria),
    });
  }
  return rows;
}

/** Options for a campaign's segment picker (id + label + live count). */
export async function segmentOptions(shop: string) {
  const rows = await listSegments(shop);
  return rows.map((r) => ({ id: r.id, label: `${r.name} · ${r.count}`, count: r.count }));
}

export async function createSegment(
  shop: string,
  input: { name: string; criteria: SegmentCriteria },
) {
  const count = await countSegmentContacts(shop, input.criteria);
  return db.segment.create({
    data: {
      shop,
      name: input.name,
      criteria: input.criteria as Prisma.InputJsonValue,
      cachedCount: count,
    },
  });
}

export async function deleteSegment(shop: string, id: string) {
  await db.segment.deleteMany({ where: { shop, id } });
}

/** A segment's criteria (for resolving a campaign's recipients at send time). */
export async function getSegmentCriteria(shop: string, id: string): Promise<SegmentCriteria | null> {
  const s = await db.segment.findFirst({ where: { shop, id } });
  if (!s) return null;
  return (s.criteria ?? {}) as SegmentCriteria;
}
