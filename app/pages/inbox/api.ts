/**
 * Inbox data layer — TanStack hooks over the conversation endpoints.
 *
 * Polling is visibility-gated: `refetchInterval` timers pause when the tab is
 * hidden (queryClient sets `refetchIntervalInBackground: false`), so a merchant
 * who leaves this tab open all day isn't hammering session tokens. The list
 * polls slower than the open thread. Shapes live in lib/endpoints/conversations.ts.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';

import {
    getThread,
    listConversations,
    markConversationRead,
    replyToConversation,
    resolveConversation,
    searchCustomers,
    setConversationAiPause,
    setConversationOptIn,
    type ApiContact,
    type ReplyPayload,
    type ThreadPage,
} from '../../lib/endpoints/conversations';
import { listTemplates } from '../../lib/endpoints/templates';
import { getAiStatus, suggestReply } from '../../lib/endpoints/ai';

export type { ApiContact, ApiConversation, ApiMessage, ListPage, ThreadPage, ReplyPayload, CustomerHit, LocationPayload, ContactsPayload, ContactCard } from '../../lib/endpoints/conversations';

// Template shape lives in one place (lib/endpoints/templates.ts). The picker
// reads a subset of `Template`; these aliases keep its existing import sites.
export type { Template as ApiTemplate, TemplateSendSpec } from '../../lib/endpoints/templates';

const LIST_POLL_MS = 30_000;
const THREAD_POLL_MS = 10_000;

export interface ListFilters {
    /** Only sent when >= 3 chars (the server also enforces the minimum). */
    search?: string;
    unread?: true;
    /** AI review filters (item 63). */
    ai?: 'needs_you' | 'answered';
}

export function useConversations(filters: ListFilters) {
    return useInfiniteQuery({
        queryKey: ['conversations', filters],
        queryFn: ({ pageParam, signal }) => listConversations(filters, pageParam, signal),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.meta?.next_cursor ?? undefined,
        refetchInterval: LIST_POLL_MS,
    });
}

export function useThread(conversationId: string | null) {
    return useInfiniteQuery({
        queryKey: ['thread', conversationId],
        enabled: conversationId !== null,
        queryFn: ({ pageParam, signal }) => getThread(conversationId as string, pageParam, signal),
        initialPageParam: undefined as string | undefined,
        // Messages come newest-first; the next cursor walks OLDER.
        getNextPageParam: (last) => last.meta?.next_cursor ?? undefined,
        refetchInterval: THREAD_POLL_MS,
    });
}

export function useResolve() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => resolveConversation(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conversations'] }),
    });
}

export function useMarkRead() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: string) => markConversationRead(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conversations'] }),
    });
}

export function useOptIn() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (vars: { id: string; optIn: boolean }) => setConversationOptIn(vars.id, vars.optIn),
        onSuccess: (_result, vars) => queryClient.invalidateQueries({ queryKey: ['thread', vars.id] }),
    });
}

/** Send a reply (text/template as JSON, media as FormData); the caller manages
 * the optimistic bubble + retry. */
export function useReply() {
    return useMutation({
        mutationFn: (vars: { id: string; payload: ReplyPayload | FormData }) => replyToConversation(vars.id, vars.payload),
    });
}

/** Shopify customer search for the New-conversation modal (>= 3 chars). */
export function useCustomerSearch(query: string) {
    return useQuery({
        queryKey: ['customer-search', query],
        enabled: query.length >= 3,
        queryFn: ({ signal }) => searchCustomers(query, signal),
        staleTime: 30_000,
    });
}

/** Approved templates only, for the composer's picker. */
export function useApprovedTemplates() {
    return useQuery({
        queryKey: ['templates', 'approved'],
        queryFn: () => listTemplates({ per_page: 100 }),
        select: (templates) => templates.filter((template) => template.can_send),
        staleTime: 60_000,
    });
}

/** Whether AI features (the Suggest-a-reply button) should show. Cached; no poll. */
export function useAiStatus() {
    return useQuery({
        queryKey: ['ai', 'status'],
        queryFn: ({ signal }) => getAiStatus(signal),
        staleTime: 5 * 60_000,
    });
}

/** Draft a reply for a conversation (human-in-loop; nothing is sent). */
export function useSuggestReply() {
    return useMutation({
        mutationFn: (id: string) => suggestReply(id),
    });
}

/** Pause or resume the bot on one conversation (item 63).
 *
 * Optimistic: the toggle flips `ai_paused` in the thread cache immediately so it
 * feels instant even over a slow tunnel, then reconciles with the server. If the
 * request fails, the previous state is restored (the caller shows the error). */
export function useAiPause() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (vars: { id: string; paused: boolean }) => setConversationAiPause(vars.id, vars.paused),
        onMutate: async (vars) => {
            const key = ['thread', vars.id];
            // Don't let an in-flight refetch clobber our optimistic write.
            await queryClient.cancelQueries({ queryKey: key });
            const previous = queryClient.getQueryData<InfiniteData<ThreadPage>>(key);
            queryClient.setQueryData<InfiniteData<ThreadPage>>(key, (old) =>
                old
                    ? {
                          ...old,
                          pages: old.pages.map((page) =>
                              page.conversation ? { ...page, conversation: { ...page.conversation, ai_paused: vars.paused } } : page,
                          ),
                      }
                    : old,
            );
            return { key, previous };
        },
        onError: (_error, _vars, context) => {
            if (context?.previous !== undefined) {
                queryClient.setQueryData(context.key, context.previous);
            }
        },
        // Reconcile with the server's truth once the write settles.
        onSettled: (_result, _error, vars) => queryClient.invalidateQueries({ queryKey: ['thread', vars.id] }),
    });
}

/** contact.name ?? wa_id — the row/thread display name. */
export function displayName(contact?: ApiContact): string {
    return contact?.name || contact?.wa_id || 'Unknown';
}
