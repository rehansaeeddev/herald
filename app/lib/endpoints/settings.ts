/**
 * Settings API — the settings hub, grouped by category, mirroring
 * SettingsController (backend). Read is one grouped GET; each editable category
 * (sending, consent) has its own PATCH that takes only the changed fields.
 */
import { api } from '../api';

export interface GeneralSettings {
    store_name: string | null;
    domain: string;
    currency: string | null;
    timezone: string | null;
}

export interface WhatsappSettings {
    status: string | null;
    phone_number: string | null;
    display_name: string | null;
}

export interface SendingSettings {
    allow_utility: boolean;
    allow_marketing: boolean;
    /** "HH:MM-HH:MM" or null. */
    quiet_hours: string | null;
    message_expiry_hours: number;
}

export interface ConsentSettings {
    require_opt_in: boolean;
}

export interface BusinessDay {
    open: string; // "HH:MM"
    close: string; // "HH:MM"
}

export interface AssistantSettings {
    mode: 'off' | 'suggest' | 'auto';
    away: boolean;
    confidence: 'cautious' | 'balanced' | 'confident';
    /** Keyed by mon..sun; a missing day = closed. Null = no schedule set. */
    business_hours: Record<string, BusinessDay> | null;
    holding_enabled: boolean;
    holding_message: string | null;
    greeting: string | null;
    knowledge: string | null;
    daily_cap: number;
    per_conversation_cap: number;
    kill: boolean;
}

export interface Settings {
    connected: boolean;
    general: GeneralSettings;
    whatsapp: WhatsappSettings;
    sending: SendingSettings;
    consent: ConsentSettings;
    assistant: AssistantSettings;
}

/** Only these categories accept a save. */
export type EditableCategory = 'sending' | 'consent' | 'assistant';

/** GET /settings — every category's current values. */
export function getSettings(): Promise<Settings> {
    return api.get<Settings>('/settings');
}

/** PATCH /settings/{category} — save the changed fields of one editable category. */
export function patchSending(fields: Partial<SendingSettings>): Promise<{ sending: SendingSettings }> {
    return api.patch<{ sending: SendingSettings }>('/settings/sending', fields);
}

export function patchConsent(fields: Partial<ConsentSettings>): Promise<{ consent: ConsentSettings }> {
    return api.patch<{ consent: ConsentSettings }>('/settings/consent', fields);
}

export function patchAssistant(fields: Partial<AssistantSettings>): Promise<{ assistant: AssistantSettings }> {
    return api.patch<{ assistant: AssistantSettings }>('/settings/assistant', fields);
}
