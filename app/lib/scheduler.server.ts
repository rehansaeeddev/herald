import db from "../db.server";
import { recordOutbound, startConversation } from "./conversation.server";
import { sendTemplateMessage } from "./whatsapp.server";
import { sendCampaign } from "./campaigns.server";

/**
 * DB-backed job queue for automation auto-fire + scheduled campaigns.
 *
 * A poller (poller.server.ts) calls processDueJobs() on an interval; it picks
 * "pending" jobs whose runAt has passed and sends them. This is fine for one
 * app instance. At scale (multi-replica), move the picker to Redis/BullMQ + a
 * dedicated worker tier and add a row lock (SELECT ... FOR UPDATE SKIP LOCKED)
 * so two workers never grab the same job — see the scale memory. The send logic
 * (processOne) stays identical; only the picker changes.
 */

const MAX_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = 5 * 60 * 1000; // 5 min

type EnqueueInput = {
  shop: string;
  kind: "automation_send" | "campaign_send";
  runAt: Date;
  automationId?: string | null;
  campaignId?: string | null;
  waId?: string | null;
  contactName?: string | null;
  phone?: string | null;
  templateName?: string | null;
  language?: string;
  variables?: string[];
  dedupeKey?: string | null;
};

/** Enqueue a job. If a dedupeKey collides, the existing job is kept (no dup). */
export async function enqueueJob(input: EnqueueInput) {
  const data = {
    shop: input.shop,
    kind: input.kind,
    automationId: input.automationId ?? null,
    campaignId: input.campaignId ?? null,
    waId: input.waId ?? null,
    contactName: input.contactName ?? null,
    phone: input.phone ?? null,
    templateName: input.templateName ?? null,
    language: input.language ?? "en_US",
    variables: input.variables ?? undefined,
    runAt: input.runAt,
    dedupeKey: input.dedupeKey ?? null,
  };
  if (input.dedupeKey) {
    // Upsert on dedupeKey so re-firing a webhook doesn't double-enqueue.
    return db.scheduledJob.upsert({
      where: { dedupeKey: input.dedupeKey },
      update: {}, // keep the original schedule
      create: data,
    });
  }
  return db.scheduledJob.create({ data });
}

/** Cancel pending jobs by a dedupeKey prefix (e.g. stop-on-recovery for a cart). */
export async function cancelPendingJobs(shop: string, dedupeKeyPrefix: string) {
  await db.scheduledJob.updateMany({
    where: { shop, status: "pending", dedupeKey: { startsWith: dedupeKeyPrefix } },
    data: { status: "cancelled" },
  });
}

/** Send one job. Returns true on success. */
async function processOne(job: {
  id: string;
  shop: string;
  kind: string;
  automationId: string | null;
  campaignId: string | null;
  waId: string | null;
  contactName: string | null;
  phone: string | null;
  templateName: string | null;
  language: string;
  variables: unknown;
}): Promise<{ ok: boolean; error?: string }> {
  const variables = Array.isArray(job.variables) ? (job.variables as string[]) : [];

  if (job.kind === "campaign_send" && job.campaignId) {
    // Fan out at send time so consent + recipients are current.
    const res = await sendCampaign(job.shop, {
      campaignId: job.campaignId,
      template: job.templateName ?? "",
      language: job.language,
      variables,
    });
    return { ok: res.ok, error: res.error };
  }

  if (job.kind === "automation_send" && job.waId && job.templateName) {
    const conversationId = await startConversation(job.shop, {
      waId: job.waId,
      name: job.contactName,
      phone: job.phone,
    });
    const res = await sendTemplateMessage(job.shop, {
      to: job.waId,
      template: job.templateName,
      language: job.language,
      variables,
    });
    await recordOutbound(job.shop, conversationId, {
      type: "template",
      templateName: job.templateName,
      waMessageId: res.ok ? res.messageId : null,
      status: res.ok ? "sent" : "failed",
    });
    if (res.ok && job.automationId) {
      await db.automation.updateMany({
        where: { shop: job.shop, id: job.automationId },
        data: { sendsCount: { increment: 1 }, lastSentAt: new Date() },
      });
    }
    return { ok: res.ok, error: res.ok ? undefined : res.error };
  }

  return { ok: false, error: "Job missing required fields." };
}

/**
 * Process due jobs across all shops. Called by the poller. Bounded per tick so
 * one tick can't run forever; the next tick picks up the rest.
 */
export async function processDueJobs(limit = 25): Promise<{ processed: number; sent: number; failed: number }> {
  const due = await db.scheduledJob.findMany({
    where: { status: "pending", runAt: { lte: new Date() } },
    orderBy: { runAt: "asc" },
    take: limit,
  });

  let sent = 0;
  let failed = 0;
  for (const job of due) {
    try {
      const result = await processOne(job);
      if (result.ok) {
        await db.scheduledJob.update({
          where: { id: job.id },
          data: { status: "sent", attempts: { increment: 1 } },
        });
        sent++;
      } else {
        await failJob(job.id, job.attempts, result.error ?? "send failed");
        failed++;
      }
    } catch (err) {
      await failJob(job.id, job.attempts, (err as Error).message);
      failed++;
    }
  }
  return { processed: due.length, sent, failed };
}

/** Mark a job failed, or reschedule with backoff if attempts remain. */
async function failJob(id: string, attempts: number, error: string) {
  const nextAttempts = attempts + 1;
  if (nextAttempts >= MAX_ATTEMPTS) {
    await db.scheduledJob.update({
      where: { id },
      data: { status: "failed", attempts: nextAttempts, lastError: error },
    });
  } else {
    await db.scheduledJob.update({
      where: { id },
      data: {
        attempts: nextAttempts,
        lastError: error,
        runAt: new Date(Date.now() + RETRY_BACKOFF_MS),
      },
    });
  }
}
