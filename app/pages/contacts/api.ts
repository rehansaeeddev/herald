import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
    getContactStats,
    getImportStatus,
    importContacts,
    listContacts,
    setConsent,
    type ConsentStatus,
} from '../../lib/endpoints/contacts';
import { getShop } from '../../lib/endpoints/shop';

// Shapes live in lib/endpoints/contacts.ts; re-exported for this page's imports.
export type { ConsentStatus, Contact, ContactStats, ImportReportRow, ImportStatus } from '../../lib/endpoints/contacts';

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
        queryFn: () => getContactStats(),
    });
}

/** Load-more list (page-based), like Activity. The total lives in the stats call. */
export function useContacts(filters: ContactFilters) {
    return useInfiniteQuery({
        queryKey: ['contacts', filters],
        queryFn: ({ pageParam, signal }) =>
            listContacts({ consent: filters.consent, q: filters.search, sort: filters.sort, dir: filters.dir, per_page: 25, page: pageParam }, signal),
        initialPageParam: 1,
        getNextPageParam: (last) =>
            last.meta && last.meta.current_page < last.meta.last_page ? last.meta.current_page + 1 : undefined,
    });
}

export function useSetConsent() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (vars: { ids: number[]; consent: ConsentStatus; confirm_consent?: boolean }) => setConsent(vars),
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
        mutationFn: (form: FormData) => importContacts(form),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['contacts'] }),
    });
}

/** Poll one import while it runs; stops once it's finished. */
export function useImportStatus(id: number | null) {
    return useQuery({
        queryKey: ['contact-import', id],
        queryFn: () => getImportStatus(id as number),
        enabled: id !== null,
        refetchInterval: (query) => {
            const status = query.state.data?.status;
            return status === 'pending' || status === 'processing' ? 1500 : false;
        },
    });
}
