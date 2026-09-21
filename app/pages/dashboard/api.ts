import { useQuery } from '@tanstack/react-query';

import { getDashboardMetrics, getHealth, getOverview, getRecentActivity } from '../../lib/endpoints/dashboard';
import { sevenDayRange } from './format';

// Shapes live in lib/endpoints/dashboard.ts; re-exported for this page's imports.
export type { ConnectionState, Overview, Metrics, HealthRow, ActivityItem } from '../../lib/endpoints/dashboard';

/**
 * Three independent queries so the page renders progressively: overview + metrics
 * paint the header, checklist and tiles the instant they land, while health fills
 * in its own card. None blocks the others — see each section's own loading state.
 */
export function useOverview() {
    return useQuery({
        queryKey: ['dashboard', 'overview'],
        queryFn: () => getOverview(),
    });
}

export function useDashboardMetrics() {
    const { from, to } = sevenDayRange();
    return useQuery({
        queryKey: ['dashboard', 'metrics', from, to],
        queryFn: () => getDashboardMetrics(from, to),
    });
}

export function useHealth() {
    return useQuery({
        queryKey: ['dashboard', 'health'],
        queryFn: () => getHealth(),
    });
}

export function useRecentActivity() {
    return useQuery({
        queryKey: ['dashboard', 'activity'],
        queryFn: () => getRecentActivity(8),
    });
}
