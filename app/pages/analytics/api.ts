import { useQuery } from '@tanstack/react-query';

import { getAnalytics, type AnalyticsRange } from '../../lib/endpoints/analytics';

export type { Analytics, AnalyticsPoint, AnalyticsRange } from '../../lib/endpoints/analytics';

/** The daily series for a range (7/30/90). Cached per range. */
export function useAnalytics(range: AnalyticsRange) {
    return useQuery({
        queryKey: ['analytics', range],
        queryFn: () => getAnalytics(range),
    });
}
