/** Small pure helpers for the dashboard — the number/percent/date formatting
 *  the original computed in its loader, kept here so the page stays declarative. */

/** Local YYYY-MM-DD for a date (the metrics endpoint validates this format). */
function isoDate(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The last 7 calendar days (inclusive) as {from, to}. The original used a rolling
 * 7×24h window off the host clock; date granularity is close enough for a headline
 * and matches the "last 7 days" subtitle.
 */
export function sevenDayRange(): { from: string; to: string } {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - 6);
    return { from: isoDate(from), to: isoDate(to) };
}

/** "12.3%" or null when there's no denominator (renders as "—"/"No data yet"). */
export function percent(numerator: number, denominator: number): string | null {
    return denominator > 0 ? `${((numerator / denominator) * 100).toFixed(1)}%` : null;
}

/** Thousands-grouped, or "—" for a falsy/zero count. */
export function count(value: number): string | null {
    return value ? value.toLocaleString() : null;
}

/** Compact relative time, verbatim to the original: now / 5m / 3h / 2d. */
export function relTime(iso: string): string {
    const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (minutes < 1) return 'now';
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h`;
    return `${Math.floor(hours / 24)}d`;
}
