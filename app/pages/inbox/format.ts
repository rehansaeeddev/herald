/** Small display formatters for the Inbox. */

/** "now" | "{m} min" | "{h} hr" | "{d}d" — relative to now. */
export function relativeTime(iso: string | null): string {
    if (!iso) return '';
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
    if (mins < 1) return 'now';
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs} hr`;
    return `${Math.floor(hrs / 24)}d`;
}

/** Locale time, e.g. "03:42 PM". */
export function formatTime(iso: string | null): string {
    if (!iso) return '';
    return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

/**
 * "{h}h {m}m" remaining, or null when past. Display only — the open/closed
 * DECISION always uses the server's `window_open`, never this clock. A few
 * minutes' drift on a cosmetic countdown is harmless; gating on it is not.
 */
export function windowLabel(windowExpiresAt: string | null): string | null {
    if (!windowExpiresAt) return null;
    const ms = new Date(windowExpiresAt).getTime() - Date.now();
    if (ms <= 0) return null;
    const totalMins = Math.floor(ms / 60_000);
    return `${Math.floor(totalMins / 60)}h ${totalMins % 60}m`;
}

/** "$1,250.00" from integer cents. */
export function formatMoney(cents: number): string {
    return '$' + (cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "Mar 2024" or null. */
export function formatMonthYear(iso: string | null): string | null {
    if (!iso) return null;
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}
