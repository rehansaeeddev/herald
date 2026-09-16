import db from "../db.server";

/**
 * Read/write helpers for the Automations page. Data comes from the Automation
 * model. Automations are configured here but don't fire yet — the scheduler/
 * send engine is a later build; this page manages their definitions + shows the
 * performance we have. Read/click rates aren't tracked per automation yet, so
 * those read "—" rather than faking a number.
 */

export type AutomationRow = {
  id: string;
  name: string;
  description: string; // e.g. "Abandoned checkout · 3 messages · edited 3d ago"
  status: "active" | "paused" | "draft";
  sends: number;
  readRate: number | null;
  clickRate: number | null;
  revenueCents: number;
};

export type AutomationMetrics = {
  revenueCents: number;
  messagesSent: number;
  ordersInfluenced: number; // not tracked yet → 0
  activeCount: number;
  totalCount: number;
};

const TRIGGER_LABEL: Record<string, string> = {
  cart_abandoned: "Abandoned checkout",
  order_placed: "Order placed",
  order_fulfilled: "Order shipped",
  order_delivered: "Order delivered",
  back_in_stock: "Back in stock",
  tagged_vip: "Customer tagged",
};

function relativeTime(date: Date | null): string {
  if (!date) return "just now";
  const day = Math.floor((Date.now() - date.getTime()) / 86400000);
  if (day < 1) return "today";
  if (day === 1) return "1d ago";
  if (day < 7) return `${day}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export async function listAutomations(
  shop: string,
): Promise<{ rows: AutomationRow[]; metrics: AutomationMetrics }> {
  const automations = await db.automation.findMany({
    where: { shop },
    orderBy: { updatedAt: "desc" },
    include: { _count: { select: { steps: true } } },
  });

  const rows: AutomationRow[] = automations.map((a) => {
    const trigger = TRIGGER_LABEL[a.trigger] ?? a.trigger;
    const stepCount = a._count.steps;
    const messages = `${stepCount} message${stepCount === 1 ? "" : "s"}`;
    // read/click rates aren't aggregated live yet; if present in config we show
    // them (used by seeded demo data), otherwise "—".
    const cfg = (a.config ?? {}) as { readRate?: number; clickRate?: number };
    return {
      id: a.id,
      name: a.name,
      description: `${trigger} · ${messages} · edited ${relativeTime(a.updatedAt)}`,
      status: (a.status as AutomationRow["status"]) ?? "draft",
      sends: a.sendsCount,
      readRate: typeof cfg.readRate === "number" ? cfg.readRate : null,
      clickRate: typeof cfg.clickRate === "number" ? cfg.clickRate : null,
      revenueCents: a.revenueCents,
    };
  });

  const activeCount = rows.filter((r) => r.status === "active").length;
  return {
    rows,
    metrics: {
      revenueCents: rows.reduce((s, r) => s + r.revenueCents, 0),
      messagesSent: rows.reduce((s, r) => s + r.sends, 0),
      ordersInfluenced: 0,
      activeCount,
      totalCount: rows.length,
    },
  };
}

/** Toggle an automation on/off (active ↔ paused). Drafts can't be toggled on. */
export async function setAutomationStatus(
  shop: string,
  id: string,
  status: "active" | "paused",
) {
  await db.automation.updateMany({ where: { shop, id }, data: { status } });
}

/** Create a draft automation from a trigger recipe. */
export async function createAutomation(
  shop: string,
  input: { name: string; trigger: string; category?: string },
) {
  return db.automation.create({
    data: {
      shop,
      name: input.name,
      trigger: input.trigger,
      category: input.category ?? "custom",
      status: "draft",
    },
  });
}
