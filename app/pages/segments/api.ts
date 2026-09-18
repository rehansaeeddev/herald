import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../lib/api';
import type { Criteria } from './format';

export interface Segment {
    id: number;
    name: string;
    criteria: Criteria;
    is_system: boolean;
    member_count: number;
    used_by_campaigns: string[];
}

export interface CreateCriteria {
    min_orders?: number;
    min_spend?: string; // major-unit decimal; the backend converts with the shop currency
    tag?: string;
}

export function useSegments() {
    return useQuery({
        queryKey: ['segments'],
        queryFn: () => api.get<{ data: Segment[] }>('/segments'),
    });
}

/** Shop currency, for the spend label + field. Shares the ['shop'] cache. */
export function useShop() {
    return useQuery({
        queryKey: ['shop'],
        queryFn: () => api.get<{ shop: { currency: string | null; name?: string; domain: string } }>('/shop'),
    });
}

export function useCreateSegment() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: { name: string; criteria: CreateCriteria }) => api.post('/segments', input),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['segments'] }),
    });
}

export function useDeleteSegment() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: number) => api.del(`/segments/${id}`),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['segments'] }),
    });
}
