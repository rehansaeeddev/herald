import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createSegment, deleteSegment, type CreateCriteria } from '../../lib/endpoints/segments';

// Shapes live in lib/endpoints/segments.ts; re-exported for this page's imports.
export type { Segment, Criteria, CreateCriteria } from '../../lib/endpoints/segments';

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
