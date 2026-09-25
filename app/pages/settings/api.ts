import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getSettings, patchAssistant, patchConsent, patchSending, type AssistantSettings, type ConsentSettings, type SendingSettings, type Settings } from '../../lib/endpoints/settings';

export type { Settings, GeneralSettings, WhatsappSettings, SendingSettings, ConsentSettings, AssistantSettings, BusinessDay } from '../../lib/endpoints/settings';

/** Every category's current values (one grouped read). */
export function useSettings() {
    return useQuery({ queryKey: ['settings'], queryFn: () => getSettings() });
}

/** Save the Sending category; the server echoes the saved group into the cache. */
export function useSaveSending() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (fields: Partial<SendingSettings>) => patchSending(fields),
        onSuccess: (data) =>
            queryClient.setQueryData(['settings'], (prev?: Settings) => (prev ? { ...prev, sending: data.sending } : prev)),
    });
}

/** Save the Customer-consent category. */
export function useSaveConsent() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (fields: Partial<ConsentSettings>) => patchConsent(fields),
        onSuccess: (data) =>
            queryClient.setQueryData(['settings'], (prev?: Settings) => (prev ? { ...prev, consent: data.consent } : prev)),
    });
}

/** Save the AI-assistant category. */
export function useSaveAssistant() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (fields: Partial<AssistantSettings>) => patchAssistant(fields),
        onSuccess: (data) =>
            queryClient.setQueryData(['settings'], (prev?: Settings) => (prev ? { ...prev, assistant: data.assistant } : prev)),
    });
}
