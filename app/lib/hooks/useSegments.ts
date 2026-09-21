import { useQuery } from '@tanstack/react-query';

import { listSegments } from '../endpoints/segments';

/** Every segment for the shop. ONE shared ['segments'] cache across pages. */
export function useSegments() {
    return useQuery({ queryKey: ['segments'], queryFn: () => listSegments() });
}
