import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { queryClient } from '../../lib/queryClient';
import {
    activateAutomation,
    createAutomation,
    deleteAutomation,
    getAutomation,
    listAutomations,
    pauseAutomation,
    updateAutomation,
    type AutomationWritePayload,
} from '../../lib/endpoints/automations';
import { listTemplates, type Template } from '../../lib/endpoints/templates';

export type { Automation, AutomationStep, AutomationMetrics, SupportedTrigger } from '../../lib/endpoints/automations';

export function useAutomations() {
    return useQuery({
        queryKey: ['automations'],
        queryFn: () => listAutomations(),
    });
}

export function useAutomation(id: string) {
    return useQuery({
        queryKey: ['automation', id],
        queryFn: () => getAutomation(id),
    });
}

/** Approved templates for the step picker (a step is just a template + a delay). */
export function useApprovedTemplates() {
    return useQuery({
        queryKey: ['templates', 'approved'],
        queryFn: () => listTemplates({ per_page: 100 }),
        select: (templates: Template[]) => templates.filter((t) => t.can_send),
        staleTime: 60_000,
    });
}

export function useCreateAutomation() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (input: AutomationWritePayload) => createAutomation(input),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['automations'] }),
    });
}

export function useUpdateAutomation(id: string) {
    return useMutation({
        mutationFn: (input: AutomationWritePayload) => updateAutomation(id, input),
        onSuccess: () => invalidate(id),
    });
}

export function useActivateAutomation(id: string) {
    return useMutation({ mutationFn: () => activateAutomation(id), onSuccess: () => invalidate(id) });
}

export function usePauseAutomation(id: string) {
    return useMutation({ mutationFn: () => pauseAutomation(id), onSuccess: () => invalidate(id) });
}

export function useDeleteAutomation(id: string) {
    return useMutation({ mutationFn: () => deleteAutomation(id), onSuccess: () => invalidate(id) });
}

function invalidate(id: string) {
    queryClient.invalidateQueries({ queryKey: ['automations'] });
    queryClient.invalidateQueries({ queryKey: ['automation', id] });
}
