import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { getShop } from '../../lib/endpoints/shop';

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

interface ContactsPage {
    data: Contact[];
    meta?: { current_page: number; last_page: number; total: number };
}

export interface ContactFilters {
    consent?: ConsentStatus;
    search?: string;
    sort?: string;
    dir?: string;
}

/** Shop currency, for "Total spent". Shares the ['shop'] cache with other pages. */
export function useShop() {
    return useQuery({
        queryKey: ['shop'],
        queryFn: () => getShop(),
    });
}

export function useContactStats() {
    return useQuery({
        queryKey: ['contact-stats'],
        queryFn: () => api.get<ContactStats>('/contacts/stats'),
    });
}

/** Load-more list (page-based), like Activity. The total lives in the stats call. */
export function useContacts(filters: ContactFilters) {
    return useInfiniteQuery({
        queryKey: ['contacts', filters],
        queryFn: ({ pageParam, signal }) =>
            api.get<ContactsPage>('/contacts', {
                params: {
                    consent: filters.consent,
                    q: filters.search,
                    sort: filters.sort,
                    dir: filters.dir,
                    per_page: 25,
                    page: pageParam,
                },
                signal,
            }),
        initialPageParam: 1,
        getNextPageParam: (last) =>
            last.meta && last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined,
    });
}

export function useSetConsent() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (vars: { ids: number[]; consent: ConsentStatus; confirm_consent?: boolean }) =>
            api.post('/contacts/consent', vars),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['contacts'] });
            queryClient.invalidateQueries({ queryKey: ['contact-stats'] });
        },
    });
}

/** Upload a CSV (multipart). Returns the queued import to poll. */
export function useImportContacts() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (form: FormData) => api.post<{ import: ImportStatus }>('/contacts/import', form),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contacts'] }),
    });
}

/** Poll one import while it runs; stops once it's finished. */
export function useImportStatus(id: number | null) {
    return useQuery({
        queryKey: ['contact-import', id],
        queryFn: () => api.get<{ import: ImportStatus }>(`/contacts/imports/${id}`),
        enabled: id !== null,
        refetchInterval: (query) => {
            const status = query.state.data?.import.status;
            return status === 'pending' || status === 'processing' ? 1500 : false;
        },
    });
}
