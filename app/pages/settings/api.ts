import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getSettings, saveSettings, type MessagingPolicy } from '../../lib/endpoints/settings';

export type { Settings, MessagingPolicy } from '../../lib/endpoints/settings';

/** The shop's messaging policy. */
export function useSettings() {
    return useQuery({ queryKey: ['settings'], queryFn: () => getSettings() });
}

/** Save the policy; the server echoes the saved state, so seed the cache with it. */
export function useSaveSettings() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (body: MessagingPolicy) => saveSettings(body),
        onSuccess: (data) => queryClient.setQueryData(['settings'], data),
    });
}
