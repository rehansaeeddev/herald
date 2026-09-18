/**
 * Inbox data layer — types matching the backend resources, and TanStack hooks
 * over the item-37 API wrapper.
 *
 * Polling is visibility-gated: `refetchInterval` timers pause when the tab is
 * hidden (queryClient sets `refetchIntervalInBackground: false`), so a merchant
 * who leaves this tab open all day isn't hammering session tokens. The list
 * polls slower than the open thread.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../lib/api';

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
    status: string;
    error_reason: string | null;
    wa_message_id: string | null;
    sent_at: string | null;
    created_at: string | null;
}

interface Cursor {
    meta?: { next_cursor?: string | null };
}
interface ListPage extends Cursor {
    data: ApiConversation[];
    /** Total unread for the shop — only the "Unread · N" chip (see backend). */
    unread_count?: number;
}
interface ThreadPage extends Cursor {
    data: ApiMessage[];
    conversation: ApiConversation;
}

const LIST_POLL_MS = 30_000;
const THREAD_POLL_MS = 10_000;

export interface ListFilters {
    /** Only sent when >= 3 chars (the server also enforces the minimum). */
    search?: string;
    unread?: true;
}

export function useConversations(filters: ListFilters) {
    return useInfiniteQuery({
        queryKey: ['conversations', filters],
        queryFn: ({ pageParam, signal }) =>
            api.get<ListPage>('/conversations', {
                params: { search: filters.search, unread: filters.unread, cursor: pageParam, per_page: 30 },
                signal,
            }),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.meta?.next_cursor ?? undefined,
        refetchInterval: LIST_POLL_MS,
    });
}

export function useThread(conversationId: string | null) {
    return useInfiniteQuery({
        queryKey: ['thread', conversationId],
        enabled: conversationId !== null,
        queryFn: ({ pageParam, signal }) =>
            api.get<ThreadPage>(`/conversations/${conversationId}`, {
                params: { cursor: pageParam, per_page: 50 },
                signal,
            }),
        initialPageParam: undefined as string | undefined,
        // Messages come newest-first; the next cursor walks OLDER.
        getNextPageParam: (last) => last.meta?.next_cursor ?? undefined,
        refetchInterval: THREAD_POLL_MS,
    });
}

export function useResolve() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => api.post(`/conversations/${id}/resolve`),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conversations'] }),
    });
}

export function useMarkRead() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => api.post(`/conversations/${id}/read`),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conversations'] }),
    });
}

export function useOptIn() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (vars: { id: string; optIn: boolean }) =>
            api.post(`/conversations/${vars.id}/opt-in`, { opt_in: vars.optIn }),
        onSuccess: (_result, vars) => queryClient.invalidateQueries({ queryKey: ['thread', vars.id] }),
    });
}

export interface ReplyPayload {
    type: 'text' | 'template';
    body?: string;
    template?: string;
    language?: string;
    components?: unknown[];
    client_message_id: string;
}

/** Send a reply (text/template as JSON, media as FormData); the caller manages
 * the optimistic bubble + retry. */
export function useReply() {
    return useMutation({
        mutationFn: (vars: { id: string; payload: ReplyPayload | FormData }) =>
            api.post(`/conversations/${vars.id}/messages`, vars.payload),
    });
}

export interface TemplateSendSpec {
    header_format: string;
    header_has_var: boolean;
    body_vars: string[];
    buttons: { index: number; sub_type: string; needs_param: 'coupon' | 'url_suffix' | null }[];
}

export interface ApiTemplate {
    id: string;
    name: string;
    category: string;
    language: string;
    status: string;
    body: string;
    variables: string[];
    sample_values: Record<string, string>;
    send_spec: TemplateSendSpec;
    can_send: boolean;
}

export interface CustomerHit {
    id: string;
    name: string;
    phone: string;
    orders_count: number;
}

/** Shopify customer search for the New-conversation modal (>= 3 chars). */
export function useCustomerSearch(query: string) {
    return useQuery({
        queryKey: ['customer-search', query],
        enabled: query.length >= 3,
        queryFn: ({ signal }) =>
            api.get<{ customers: CustomerHit[]; error?: string }>('/customers/search', { params: { q: query }, signal }),
        staleTime: 30_000,
    });
}

/** Approved templates only, for the composer's picker. */
export function useApprovedTemplates() {
    return useQuery({
        queryKey: ['templates', 'approved'],
        queryFn: () => api.get<{ data: ApiTemplate[] }>('/templates', { params: { per_page: 100 } }),
        select: (response) => response.data.filter((template) => template.can_send),
        staleTime: 60_000,
    });
}

/** contact.name ?? wa_id — the row/thread display name. */
export function displayName(contact?: ApiContact): string {
    return contact?.name || contact?.wa_id || 'Unknown';
}
