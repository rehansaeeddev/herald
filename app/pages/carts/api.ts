/**
 * Carts & orders data layer — TanStack hooks over the /commerce endpoints.
 * Shapes live in lib/endpoints/commerce.ts. The three tables are cursor-paginated
 * ("Load more"); the metric cards + tab counts come from one metrics call.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
    backfillCommerce,
    confirmCod,
    getCommerceMetrics,
    listCheckouts,
    listOrders,
    recoverCheckout,
} from '../../lib/endpoints/commerce';
import { listTemplates } from '../../lib/endpoints/templates';

export type { Checkout, Order, CommerceMetrics, LineItem } from '../../lib/endpoints/commerce';

const PER_PAGE = 25;

/** The four headline cards + the three tab counts. */
export function useCommerceMetrics() {
    return useQuery({
        queryKey: ['commerce-metrics'],
        queryFn: () => getCommerceMetrics(),
    });
}

/** Abandoned checkouts (status=open), newest first. */
export function useCheckouts() {
    return useInfiniteQuery({
        queryKey: ['checkouts', 'open'],
        queryFn: ({ pageParam, signal }) => listCheckouts({ status: 'open', per_page: PER_PAGE }, pageParam, signal),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.meta?.next_cursor ?? undefined,
    });
}

/** All orders, newest processed first. */
export function useOrders() {
    return useInfiniteQuery({
        queryKey: ['orders', 'all'],
        queryFn: ({ pageParam, signal }) => listOrders({ per_page: PER_PAGE }, pageParam, signal),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.meta?.next_cursor ?? undefined,
    });
}

/** Cash-on-delivery orders only. */
export function useCodOrders() {
    return useInfiniteQuery({
        queryKey: ['orders', 'cod'],
        queryFn: ({ pageParam, signal }) => listOrders({ cod: true, per_page: PER_PAGE }, pageParam, signal),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.meta?.next_cursor ?? undefined,
    });
}

/** Approved, sendable templates for the recovery / COD modal. */
export function useApprovedTemplates() {
    return useQuery({
        queryKey: ['templates', 'approved'],
        queryFn: () => listTemplates({ per_page: 100 }),
        select: (templates) => templates.filter((template) => template.can_send),
        staleTime: 60_000,
    });
}

export function useRecoverCheckout() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (vars: { id: number; template: string; language: string; components: unknown[] }) =>
            recoverCheckout(vars.id, { template: vars.template, language: vars.language, components: vars.components }),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['checkouts'] });
            qc.invalidateQueries({ queryKey: ['commerce-metrics'] });
        },
    });
}

export function useCodConfirm() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (vars: { id: number; template: string; language: string; components: unknown[] }) =>
            confirmCod(vars.id, { template: vars.template, language: vars.language, components: vars.components }),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['orders'] });
            qc.invalidateQueries({ queryKey: ['commerce-metrics'] });
        },
    });
}

/** Queue the one-time Shopify backfill, then refresh everything on this page. */
export function useBackfill() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: () => backfillCommerce(),
        onSuccess: () => {
            qc.invalidateQueries({ queryKey: ['checkouts'] });
            qc.invalidateQueries({ queryKey: ['orders'] });
            qc.invalidateQueries({ queryKey: ['commerce-metrics'] });
        },
    });
}
