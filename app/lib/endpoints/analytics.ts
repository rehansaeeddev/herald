/**
 * Analytics API — the daily time series, mirroring AnalyticsController (backend).
 * Every field is a real aggregate of data Herald already stores.
 */
import { api } from '../api';

export interface AnalyticsPoint {
    date: string;
    sent: number;
    delivered: number;
    read: number;
    inbound: number;
    carts_recovered: number;
}

export interface AnalyticsTotals {
    sent: number;
    delivered: number;
    read: number;
    inbound: number;
    carts_recovered: number;
}

export interface Analytics {
    range_days: number;
    timezone: string;
    has_data: boolean;
    totals: AnalyticsTotals;
    series: AnalyticsPoint[];
}

export type AnalyticsRange = 7 | 30 | 90;

/** GET /analytics?range= — the daily series + totals for the range. */
export function getAnalytics(range: AnalyticsRange): Promise<Analytics> {
    return api.get<Analytics>('/analytics', { params: { range } });
}
