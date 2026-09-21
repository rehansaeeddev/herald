/**
 * Setup API — the wizard's status + the persisted skip, mirroring SetupController
 * (backend). All three signals are real; there are no fake checkmarks.
 */
import { api } from '../api';

export interface SetupStatus {
    connected: boolean;
    automations_active: number;
    test_sent: boolean;
    dismissed_at: string | null;
}

/** GET /setup/status. */
export function getSetupStatus(): Promise<SetupStatus> {
    return api.get<SetupStatus>('/setup/status');
}

/** POST /setup/dismiss — remember "Skip for now". */
export function dismissSetup(): Promise<{ dismissed_at: string | null }> {
    return api.post<{ dismissed_at: string | null }>('/setup/dismiss', {});
}
