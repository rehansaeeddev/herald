import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../lib/api';
import type { TemplateStatus } from './constants';
import type { CoreFields } from './validation';

export interface UsedBy {
    automations: string[];
    campaigns: string[];
}

export interface ApiTemplate {
    id: number;
    name: string;
    category: string;
    language: string;
    status: TemplateStatus;
    meta_template_id: string | null;
    rejection_reason: string | null;
    body: string;
    header: { format: string; text?: string } | null;
    footer: string | null;
    buttons: Array<{ type: string; text: string; value?: string }>;
    variables: string[];
    sample_values: Record<string, string>;
    sends_count: number;
    last_used_at: string | null;
    is_draft: boolean;
    can_send: boolean;
    used_by: UsedBy;
    updated_at: string | null;
}

/** All of the shop's templates — the list filters/sorts these in-browser (a shop
 *  is capped at 250 by Meta, so one fetch and instant filtering is correct). */
export function useTemplates() {
    return useQuery({
        queryKey: ['templates'],
        queryFn: () => api.get<{ templates: ApiTemplate[] }>('/templates'),
    });
}

/** Connection status, to tell "not connected" apart from "connected, no templates".
 *  Shares the ['connection'] cache with the Connection page. */
export function useConnectionStatus() {
    return useQuery({
        queryKey: ['connection'],
        queryFn: () => api.get<{ connection: { status: string } | null }>('/whatsapp/connection'),
    });
}

export function useSyncTemplates() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => api.post<{ synced: number }>('/templates/sync'),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['templates'] }),
    });
}

export function useCreateTemplate() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: CoreFields & { mode?: 'submit' }) => api.post<{ template: ApiTemplate }>('/templates', input),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['templates'] }),
    });
}

/** Delete one template. `confirm` overrides the in-use / shared warnings (see the
 *  409 template_delete_confirm flow) — the backend then detaches the references. */
export function useDeleteTemplate() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, confirm }: { id: number; confirm?: boolean }) =>
            api.del(`/templates/${id}${confirm ? '?confirm=1' : ''}`),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['templates'] }),
    });
}
