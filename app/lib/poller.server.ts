import { processDueJobs } from "./scheduler.server";

/**
 * In-process poller for DEV: ticks every 30s and sends due jobs. Guarded so HMR
 * / repeated imports don't start multiple timers.
 *
 * PRODUCTION: do NOT rely on this — with multiple app replicas each would poll
 * and you'd double-send. Run processDueJobs() from ONE dedicated worker process
 * (or move to Redis/BullMQ) and set DISABLE_POLLER=true on the web tier. See the
 * scale memory.
 */

const INTERVAL_MS = 30_000;

// eslint-disable-next-line no-var
declare global {
  var __heraldPoller: ReturnType<typeof setInterval> | undefined;
}

export function startPoller() {
  if (process.env.DISABLE_POLLER === "true") return;
  if (global.__heraldPoller) return; // already running (guards HMR restarts)

  global.__heraldPoller = setInterval(async () => {
    try {
      const r = await processDueJobs();
      if (r.processed > 0) {
        console.log(`[poller] processed ${r.processed} (sent ${r.sent}, failed ${r.failed})`);
      }
    } catch (err) {
      console.error("[poller] tick failed", err);
    }
  }, INTERVAL_MS);

  console.log("[poller] started (dev, in-process, 30s). Production: run a dedicated worker.");
}
