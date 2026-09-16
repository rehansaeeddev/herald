import db from "../db.server";

/**
 * Read/write helpers for the Campaigns page (one-off broadcasts to a segment).
 * Data comes from the Campaign model. Campaigns are drafted here; the actual
 * scheduled send engine is a later build. "Read rate" uses deliveredCount as the
 * closest signal we track; per-message read receipts aren't aggregated yet.
 */

export type CampaignRow = {
  id: string;
  name: string;
  audience: string; // segment + schedule/sent subline
  status: "draft" | "scheduled" | "sending" | "sent" | "failed";
  recipients: number;
  readRate: number | null;
  clickRate: number | null;
  revenueCents: number;
};

export type CampaignMetrics = {
  messagesSent: number; // last 30 days
  readRate: number; // percent of delivered/sent
  revenueCents: number;
  orders: number; // not tracked → 0
  optOutRate: number; // not tracked → 0
};

function relativeTime(date: Date | null): string {
  if (!date) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function audienceLine(c: {
  status: string;
  scheduledAt: Date | null;
  sentAt: Date | null;
  sentCount: number;
}): string {
  if (c.status === "scheduled" && c.scheduledAt) {
    return `Sends ${relativeTime(c.scheduledAt)}`;
  }
  if (c.status === "sent" && c.sentAt) return `Sent ${relativeTime(c.sentAt)}`;
  if (c.status === "sending") return "Sending now";
  if (c.status === "failed") return "Couldn’t send";
  return "Draft";
}

export async function listCampaigns(
  shop: string,
): Promise<{ rows: CampaignRow[]; metrics: CampaignMetrics }> {
  const campaigns = await db.campaign.findMany({
    where: { shop },
    orderBy: { updatedAt: "desc" },
  });

  const rows: CampaignRow[] = campaigns.map((c) => ({
    id: c.id,
    name: c.name,
    audience: audienceLine(c),
    status: (c.status as CampaignRow["status"]) ?? "draft",
    recipients: c.sentCount,
    readRate: c.sentCount ? Math.round((c.deliveredCount / c.sentCount) * 100) : null,
    clickRate: c.sentCount ? Math.round((c.repliedCount / c.sentCount) * 100) : null,
    revenueCents: c.revenueCents,
  }));

  const since = new Date(Date.now() - 30 * 86400000);
  const recent = campaigns.filter((c) => c.sentAt && c.sentAt >= since);
  const sent = recent.reduce((s, c) => s + c.sentCount, 0);
  const delivered = recent.reduce((s, c) => s + c.deliveredCount, 0);

  return {
    rows,
    metrics: {
      messagesSent: sent,
      readRate: sent ? Math.round((delivered / sent) * 100) : 0,
      revenueCents: campaigns.reduce((s, c) => s + c.revenueCents, 0),
      orders: 0,
      optOutRate: 0,
    },
  };
}

/** Create a draft campaign. */
export async function createCampaign(shop: string, input: { name: string }) {
  return db.campaign.create({
    data: { shop, name: input.name, status: "draft" },
  });
}
