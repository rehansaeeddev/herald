/**
 * Conversations API — one definition of the /conversations + /customers shapes +
 * functions, mirroring the Inbox controllers/resources (backend). The list and
 * thread are cursor-paginated; the hooks in pages/inbox/api.ts add the polling.
 */
import { api } from '../api';

export interface ApiContact {
    id: string;
    wa_id: string;
    name: string | null;
    phone: string | null;
    email: string | null;
    consent_status: string;
    opt_in: boolean;
    opt_in_source: string | null;
    opt_in_at: string | null;
    shopify_customer_id: string | null;
    orders_count: number;
    total_spend_cents: number;
    tags: string[];
    last_message_at: string | null;
    created_at: string | null;
}

export interface ApiConversation {
    id: string;
    status: string;
    unread: boolean;
    window_open: boolean;
    window_expires_at: string | null;
    last_message_preview: string | null;
    last_message_at: string | null;
    tags: string[];
    /** Set when the AI handed this chat to a human ("Needs you"); null once handled. */
    ai_handoff_at: string | null;
    /** An agent has silenced the bot on this chat. */
    ai_paused: boolean;
    contact?: ApiContact;
}

export interface ApiMessage {
    id: string;
    client_message_id: string | null;
    direction: 'inbound' | 'outbound' | string;
    from_bot: boolean;
    type: string;
    body: string | null;
    template_name: string | null;
    media_id: string | null;
    media_type: string | null;
    media_mime: string | null;
    media_status: 'pending' | 'stored' | 'unavailable' | null;
    /** A WhatsApp voice note (vs an uploaded audio file) — item 55. */
    is_voice: boolean;
    /** A document's original filename, for the download link — item 55. */
    media_filename: string | null;
    /** A customer's reaction attached to this message (👍 …); null if none — item 55. */
    reaction_emoji: string | null;
    /** Structured data for location / contacts messages; null otherwise — item 56. */
    payload: LocationPayload | ContactsPayload | null;
    status: string;
    error_reason: string | null;
    wa_message_id: string | null;
    sent_at: string | null;
    created_at: string | null;
}

/** A shared pin (item 56). Fields are best-effort — a bare pin has only coords. */
export interface LocationPayload {
    latitude?: number;
    longitude?: number;
    name?: string;
    address?: string;
}

export interface ContactCard {
    name?: string;
    phones?: { phone: string; wa_id?: string }[];
}

/** One or more shared contact cards (item 56). */
export interface ContactsPayload {
    contacts: ContactCard[];
}

interface Cursor {
    meta?: { next_cursor?: string | null };
}

export interface ListPage extends Cursor {
    data: ApiConversation[];
    /** Total unread for the shop — only the "Unread · N" chip. */
    unread_count?: number;
}

export interface ThreadPage extends Cursor {
    data: ApiMessage[];
    conversation: ApiConversation;
}

export interface ReplyPayload {
    type: 'text' | 'template';
    body?: string;
    template?: string;
    language?: string;
    components?: unknown[];
    client_message_id: string;
}

export interface CustomerHit {
    id: string;
    name: string;
    phone: string;
    orders_count: number;
}

/** GET /conversations — one page of the conversation list. */
export function listConversations(filters: { search?: string; unread?: boolean; ai?: 'needs_you' | 'answered' }, cursor: string | undefined, signal?: AbortSignal): Promise<ListPage> {
    return api.get<ListPage>('/conversations', { params: { search: filters.search, unread: filters.unread, ai: filters.ai, cursor, per_page: 30 }, signal });
}

/** GET /conversations/{id} — one page of a thread's messages (newest first). */
export function getThread(id: string, cursor: string | undefined, signal?: AbortSignal): Promise<ThreadPage> {
    return api.get<ThreadPage>(`/conversations/${id}`, { params: { cursor, per_page: 50 }, signal });
}

/** POST /conversations/{id}/resolve — close the conversation. */
export function resolveConversation(id: string): Promise<void> {
    return api.post(`/conversations/${id}/resolve`).then(() => undefined);
}

/** POST /conversations/{id}/read — mark it read. */
export function markConversationRead(id: string): Promise<void> {
    return api.post(`/conversations/${id}/read`).then(() => undefined);
}

/** POST /conversations/{id}/opt-in — record the contact's marketing consent. */
export function setConversationOptIn(id: string, optIn: boolean): Promise<void> {
    return api.post(`/conversations/${id}/opt-in`, { opt_in: optIn }).then(() => undefined);
}

/** POST /conversations/{id}/ai-pause — pause or resume the bot on one chat. */
export function setConversationAiPause(id: string, paused: boolean): Promise<void> {
    return api.post(`/conversations/${id}/ai-pause`, { paused }).then(() => undefined);
}

/** POST /conversations/{id}/messages — send a reply (JSON, or FormData for media). */
export function replyToConversation(id: string, payload: ReplyPayload | FormData): Promise<unknown> {
    return api.post(`/conversations/${id}/messages`, payload);
}

/** GET /customers/search — Shopify customer search for the New-conversation modal. */
export function searchCustomers(query: string, signal?: AbortSignal): Promise<{ customers: CustomerHit[]; error?: string }> {
    return api.get<{ customers: CustomerHit[]; error?: string }>('/customers/search', { params: { q: query }, signal });
}
