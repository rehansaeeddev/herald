/**
 * Dashboard API — one definition of the /dashboard/* shapes, mirroring
 * DashboardController (backend). Overview / metrics / health are three
 * independent calls so the page can paint progressively.
 */
import { api } from '../api';

export type ConnectionState = 'connected' | 'disconnected' | 'none';

export interface Overview {
    greeting: string;
    shop_name: string;
    shop_domain: string;
    connection: { state: ConnectionState; phone: string | null };
    automations: { active: number; top: Array<{ id: string; name: string; sends: number }> };
}

export interface Metrics {
    range: { from: string; to: string };
    conversations: { total: number; unread: number; open: number };
    messages: { sent: number; delivered: number; read: number; failed: number; inbound: number };
}

export interface HealthRow {
    key: string;
    label: string;
    value: string;
    tone: string;
}

export interface ActivityItem {
    id: string;
    category: string;
    tone: string;
    text: string;
    created_at: string;
}

/** GET /dashboard/overview — greeting, connection state, top automations. */
export function getOverview(): Promise<Overview> {
    return api.get<Overview>('/dashboard/overview');
}

/** GET /dashboard/metrics?from&to — conversation + message counts for the range. */
export function getDashboardMetrics(from: string, to: string): Promise<Metrics> {
    return api.get<Metrics>('/dashboard/metrics', { params: { from, to } });
}

/** GET /dashboard/health — status rows from stored signals (no external call). */
export function getHealth(): Promise<HealthRow[]> {
    return api.get<{ rows: HealthRow[] }>('/dashboard/health').then((r) => r.rows);
}

/** GET /activity — the most recent events, for the dashboard's activity card. */
export function getRecentActivity(perPage = 8): Promise<ActivityItem[]> {
    return api.get<{ data: ActivityItem[] }>('/activity', { params: { per_page: perPage } }).then((r) => r.data);
}
