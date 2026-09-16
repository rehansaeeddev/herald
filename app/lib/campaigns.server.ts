import db from "../db.server";
import { recordOutbound, startConversation } from "./conversation.server";
import { sendTemplateMessage } from "./whatsapp.server";
import { getSegmentCriteria, resolveSegmentContacts } from "./segments.server";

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
  recipientCount: number; // how many it WILL reach (segment or all opted-in)
  segmentId: string | null;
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

  // "All opted-in" count, computed once and reused for segmentless campaigns.
  const allOptedIn = await countSubscribed(shop);

  const rows: CampaignRow[] = [];
  for (const c of campaigns) {
    let recipientCount = allOptedIn;
    if (c.segmentId) {
      const criteria = await getSegmentCriteria(shop, c.segmentId);
      recipientCount = criteria ? (await resolveSegmentContacts(shop, criteria)).length : 0;
    }
    rows.push({
      id: c.id,
      name: c.name,
      audience: audienceLine(c),
      status: (c.status as CampaignRow["status"]) ?? "draft",
      recipients: c.sentCount,
      recipientCount,
      segmentId: c.segmentId,
      readRate: c.sentCount ? Math.round((c.deliveredCount / c.sentCount) * 100) : null,
      clickRate: c.sentCount ? Math.round((c.repliedCount / c.sentCount) * 100) : null,
      revenueCents: c.revenueCents,
    });
  }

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

/** Create a draft campaign (optionally targeting a segment). */
export async function createCampaign(
  shop: string,
  input: { name: string; segmentId?: string | null },
) {
  return db.campaign.create({
    data: { shop, name: input.name, status: "draft", segmentId: input.segmentId ?? null },
  });
}

/** How many contacts a broadcast would actually reach (opted-in only). */
export async function countSubscribed(shop: string): Promise<number> {
  return db.contact.count({ where: { shop, consentStatus: "subscribed" } });
}

/** Mark a campaign as scheduled (the poller sends it at runAt). */
export async function markCampaignScheduled(
  shop: string,
  input: { campaignId: string; template: string; runAt: Date },
) {
  await db.campaign.updateMany({
    where: { shop, id: input.campaignId },
    data: { status: "scheduled", templateName: input.template, scheduledAt: input.runAt },
  });
}

// Safety cap for a single synchronous broadcast. Larger lists need a background
// queue (Meta throughput limits + request timeouts) — that's a later build.
const MAX_BROADCAST = 200;

export type SendCampaignResult = {
  ok: boolean;
  sent: number;
  failed: number;
  total: number;
  capped: boolean;
  error?: string;
};

/**
 * Send a campaign now: broadcast an approved template to opted-in contacts only.
 * Consent is enforced by the query (never sends to non-subscribed). Each send is
 * recorded as a conversation/message so it shows in the Inbox. Sent
 * sequentially — fine for the capped list size; large lists need a queue.
 */
export async function sendCampaign(
  shop: string,
  input: {
    campaignId: string;
    template: string;
    language: string;
    variables: string[];
    header?: { type: "text" | "image" | "video" | "document"; value: string };
    buttons?: { subType: string; index: string; parameters: unknown[] }[];
  },
): Promise<SendCampaignResult> {
  if (!input.template) {
    return { ok: false, sent: 0, failed: 0, total: 0, capped: false, error: "Pick a template." };
  }
  // Resolve recipients: a targeted segment, or all opted-in. Consent is enforced
  // in both paths (segments are opted-in only; the fallback filters subscribed).
  const campaign = await db.campaign.findFirst({ where: { shop, id: input.campaignId } });
  let contacts;
  if (campaign?.segmentId) {
    const criteria = await getSegmentCriteria(shop, campaign.segmentId);
    contacts = criteria ? await resolveSegmentContacts(shop, criteria) : [];
  } else {
    contacts = await db.contact.findMany({ where: { shop, consentStatus: "subscribed" } });
  }
  const capped = contacts.length > MAX_BROADCAST;
  const batch = capped ? contacts.slice(0, MAX_BROADCAST) : contacts;

  await db.campaign.updateMany({
    where: { shop, id: input.campaignId },
    data: { status: "sending" },
  });

  let sent = 0;
  let failed = 0;
  for (const c of batch) {
    if (!c.waId) continue;
    const conversationId = await startConversation(shop, {
      waId: c.waId,
      name: c.name,
      phone: c.phone,
    });
    const res = await sendTemplateMessage(shop, {
      to: c.waId,
      template: input.template,
      language: input.language,
      variables: input.variables,
      header: input.header,
      buttons: input.buttons,
    });
    await recordOutbound(shop, conversationId, {
      type: "template",
      templateName: input.template,
      waMessageId: res.ok ? res.messageId : null,
      status: res.ok ? "sent" : "failed",
    });
    if (res.ok) sent++;
    else failed++;
  }

  await db.campaign.updateMany({
    where: { shop, id: input.campaignId },
    data: {
      status: sent > 0 ? "sent" : "failed",
      templateName: input.template,
      sentCount: sent,
      sentAt: new Date(),
    },
  });

  return { ok: sent > 0, sent, failed, total: batch.length, capped };
}
