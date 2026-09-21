import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { createSegment, deleteSegment, listSegments, type CreateCriteria } from '../../lib/endpoints/segments';
import { getShop } from '../../lib/endpoints/shop';

// Shapes live in lib/endpoints/segments.ts; re-exported for this page's imports.
export type { Segment, Criteria, CreateCriteria } from '../../lib/endpoints/segments';

export function useSegments() {
    return useQuery({
        queryKey: ['segments'],
        queryFn: () => listSegments(),
    });
}

/** Shop currency, for the spend label + field. Shares the ['shop'] cache. */
export function useShop() {
    return useQuery({
        queryKey: ['shop'],
        queryFn: () => getShop(),
    });
}

export function useCreateSegment() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: { name: string; criteria: CreateCriteria }) => createSegment(input),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['segments'] }),
    });
}

export function useDeleteSegment() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: number) => deleteSegment(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['segments'] }),
    });
}
