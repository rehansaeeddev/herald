/**
 * Contacts API — one definition of the /contacts shapes + functions, mirroring
 * ContactController + ContactResource (backend). The list is page-based (load
 * more); the total lives in the stats call.
 */
import { api } from '../api';

export type ConsentStatus = 'subscribed' | 'unsubscribed' | 'none';

export interface Contact {
    id: number;
    wa_id: string;
    name: string;
    phone: string;
    country: string | null;
    email: string | null;
    consent_status: ConsentStatus;
    opt_in_source: string | null;
    opt_in_at: string | null;
    orders_count: number;
    total_spend_cents: number;
    tags: string[];
    last_message_at: string | null;
    created_at: string | null;
}

export interface ContactStats {
    all: number;
    subscribed: number;
    unsubscribed: number;
    none: number;
    opt_in_rate: number;
}

export interface ImportReportRow {
    row: number;
    reason: string;
    value: string;
}

export interface ImportStatus {
    id: number;
    status: 'pending' | 'processing' | 'completed' | 'failed' | string;
    filename: string;
    total_rows: number | null;
    processed_rows: number | null;
    added: number | null;
    updated: number | null;
    skipped: number | null;
    subscribed: number | null;
    report: ImportReportRow[];
    error: string | null;
    finished_at: string | null;
}

export interface ContactsPage {
    data: Contact[];
    meta?: { current_page: number; last_page: number; total: number };
}

export interface ContactListParams {
    consent?: ConsentStatus;
    q?: string;
    sort?: string;
    dir?: string;
    per_page?: number;
    page?: number;
}

/** GET /contacts/stats — the metric cards + tab totals. */
export function getContactStats(): Promise<ContactStats> {
    return api.get<ContactStats>('/contacts/stats');
}

/** GET /contacts — one page of contacts (the page shape, for the load-more list). */
export function listContacts(params: ContactListParams, signal?: AbortSignal): Promise<ContactsPage> {
    return api.get<ContactsPage>('/contacts', { params: params as Record<string, string | number | undefined>, signal });
}

/** POST /contacts/consent — set consent for a batch of contacts. */
export function setConsent(vars: { ids: number[]; consent: ConsentStatus; confirm_consent?: boolean }): Promise<void> {
    return api.post('/contacts/consent', vars).then(() => undefined);
}

/** POST /contacts/import — upload a CSV (multipart); returns the queued import. */
export function importContacts(form: FormData): Promise<ImportStatus> {
    return api.post<{ import: ImportStatus }>('/contacts/import', form).then((r) => r.import);
}

/** GET /contacts/imports/{id} — poll one import's progress. */
export function getImportStatus(id: number): Promise<ImportStatus> {
    return api.get<{ import: ImportStatus }>(`/contacts/imports/${id}`).then((r) => r.import);
}

/** GET /contacts/{id}/export — the contact's data, for the GDPR export. */
export function exportContact(id: number): Promise<unknown> {
    return api.get<unknown>(`/contacts/${id}/export`);
}
