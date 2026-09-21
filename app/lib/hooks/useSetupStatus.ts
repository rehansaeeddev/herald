import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { dismissSetup, getSetupStatus, type SetupStatus } from '../endpoints/setup';

export type { SetupStatus } from '../endpoints/setup';

/**
 * The onboarding signals — connected, active automations, test sent — plus the
 * persisted skip. ONE shared ['setup'] cache, read by both the Setup wizard and
 * the Dashboard's onboarding nudge, so completing a step in one place updates the
 * other.
 */
export function useSetupStatus() {
    return useQuery({ queryKey: ['setup'], queryFn: () => getSetupStatus() });
}

/** True once all three onboarding steps are done. */
export function setupComplete(status: SetupStatus | undefined): boolean {
    return Boolean(status && status.connected && status.automations_active > 0 && status.test_sent);
}

/** Persist "Skip for now" and refresh the shared status. */
export function useDismissSetup() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: () => dismissSetup(),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['setup'] }),
    });
}
