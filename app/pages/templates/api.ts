import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../lib/api';
import {
    createTemplate,
    deleteTemplate,
    getTemplate,
    listTemplates,
    submitTemplate,
    syncTemplates,
    testSendTemplate,
    updateTemplateDraft,
} from '../../lib/endpoints/templates';
import type { CoreFields } from './validation';

// One template shape, defined in lib/endpoints/templates.ts. Re-exported as
// ApiTemplate for this page's existing import sites.
export type { Template as ApiTemplate } from '../../lib/endpoints/templates';

/** All of the shop's templates — the list filters/sorts these in-browser (a shop
 *  is capped at 250 by Meta, so one fetch and instant filtering is correct). */
export function useTemplates() {
    return useQuery({
        queryKey: ['templates'],
        queryFn: () => listTemplates(),
    });
}

/** One template, for the editor. */
export function useTemplate(id: string) {
    return useQuery({
        queryKey: ['template', id],
        queryFn: () => getTemplate(id),
    });
}

export interface TemplatePayload {
    name: string;
    category: string;
    language: string;
    body: string;
    footer?: string;
    buttons: Array<{ type: string; text: string; value?: string }>;
    values: Record<string, string>;
}

export function useUpdateTemplate(id: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: TemplatePayload) => updateTemplateDraft(id, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['templates'] });
            queryClient.invalidateQueries({ queryKey: ['template', id] });
        },
    });
}

export function useSubmitTemplate(id: string) {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: TemplatePayload) => submitTemplate(id, payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['templates'] });
            queryClient.invalidateQueries({ queryKey: ['template', id] });
        },
    });
}

/** Test-send: body is a {var: value} map; buttons a {index: value} map. */
export function useTestSend(id: string) {
    return useMutation({
        mutationFn: (input: { to: string; body: Record<string, string>; buttons: Record<string, string> }) =>
            testSendTemplate(id, input),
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
        mutationFn: () => syncTemplates(),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['templates'] }),
    });
}

export function useCreateTemplate() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: CoreFields & { mode?: 'submit' }) => createTemplate(input),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['templates'] }),
    });
}

/** Delete one template. `confirm` overrides the in-use / shared warnings (see the
 *  409 template_delete_confirm flow) — the backend then detaches the references. */
export function useDeleteTemplate() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({ id, confirm }: { id: number; confirm?: boolean }) => deleteTemplate(id, confirm),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['templates'] }),
    });
}
