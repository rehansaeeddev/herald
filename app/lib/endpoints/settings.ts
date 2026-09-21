/**
 * Settings API — the shop's messaging policy, mirroring SettingsController
 * (backend). Every field is a real whatsapp_connections column that drives
 * sending (consent gate + quiet-hours postponement).
 */
import { api } from '../api';

export interface MessagingPolicy {
    allow_utility: boolean;
    allow_marketing: boolean;
    require_opt_in: boolean;
    /** "HH:MM-HH:MM" or null for none. */
    quiet_hours: string | null;
}

export interface Settings {
    connected: boolean;
    messaging: MessagingPolicy;
}

/** GET /settings — the current messaging policy. */
export function getSettings(): Promise<Settings> {
    return api.get<Settings>('/settings');
}

/** PUT /settings — save the messaging policy; returns the saved state. */
export function saveSettings(body: MessagingPolicy): Promise<Settings> {
    return api.put<Settings>('/settings', body);
}
