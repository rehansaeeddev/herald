import type { Automation, AutomationStatus } from '../../lib/endpoints/automations';
import { TRIGGER_LABELS } from '../../lib/endpoints/automations';

export type BadgeTone = 'success' | 'info' | 'warning' | 'critical' | undefined;

/**
 * The status badge. An automation stuck on a trigger we can't fire yet shows
 * "Trigger not available yet" (never "Paused" — that implies the merchant could
 * just resume it), so the badge is driven by trigger_supported first.
 */
export function statusBadge(automation: Pick<Automation, 'status' | 'trigger_supported'>): { label: string; tone: BadgeTone } {
    if (!automation.trigger_supported) return { label: 'Trigger not available yet', tone: 'warning' };
    switch (automation.status) {
        case 'active':
            return { label: 'Active', tone: 'success' };
        case 'paused':
            return { label: 'Paused', tone: undefined };
        default:
            return { label: 'Draft', tone: undefined };
    }
}

export function triggerLabel(trigger: string): string {
    return TRIGGER_LABELS[trigger] ?? trigger;
}

/** A delay in minutes → a short human phrase. */
export function delayLabel(minutes: number): string {
    if (!minutes) return 'Immediately';
    if (minutes < 60) return `After ${minutes} min`;
    if (minutes < 1440) {
        const h = Math.round(minutes / 60);
        return `After ${h} hour${h === 1 ? '' : 's'}`;
    }
    const d = Math.round(minutes / 1440);
    return `After ${d} day${d === 1 ? '' : 's'}`;
}

/** "N of M (X%)" — a rate that never reads as a triumphant 100% on tiny numbers. */
export function rateLabel(part: number, whole: number): string {
    if (!whole) return '—';
    return `${Math.round((part / whole) * 100)}% (${part} of ${whole})`;
}

/** Draft automations show no funnel counters yet. */
export function hasSends(automation: Pick<Automation, 'sent_count'>): boolean {
    return automation.sent_count > 0;
}

export function statusRank(status: AutomationStatus): number {
    return status === 'active' ? 0 : status === 'paused' ? 1 : 2;
}
