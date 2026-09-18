import { useQuery } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { sevenDayRange } from './format';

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

/**
 * Three independent queries so the page renders progressively: overview + metrics
 * paint the header, checklist and tiles the instant they land, while health fills
 * in its own card. None blocks the others — see each section's own loading state.
 */
export function useOverview() {
    return useQuery({
        queryKey: ['dashboard', 'overview'],
        queryFn: () => api.get<Overview>('/dashboard/overview'),
    });
}

export function useDashboardMetrics() {
    const { from, to } = sevenDayRange();
    return useQuery({
        queryKey: ['dashboard', 'metrics', from, to],
        queryFn: () => api.get<Metrics>(`/dashboard/metrics?from=${from}&to=${to}`),
    });
}

export function useHealth() {
    return useQuery({
        queryKey: ['dashboard', 'health'],
        queryFn: () => api.get<{ rows: HealthRow[] }>('/dashboard/health'),
    });
}

export function useRecentActivity() {
    return useQuery({
        queryKey: ['dashboard', 'activity'],
        queryFn: () => api.get<{ data: ActivityItem[] }>('/activity?per_page=8'),
    });
}
