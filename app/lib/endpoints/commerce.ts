/**
 * Commerce API — one definition of the /commerce/* shapes + functions, mirroring
 * CommerceController + CheckoutResource/OrderResource + CartMetrics (backend).
 * The three lists are cursor-paginated (like conversations); the tab counts and
 * headline numbers come from the metrics call, not the lists.
 */
import { api } from '../api';

export interface LineItem {
    title: string;
    quantity: number;
}

export interface Checkout {
    id: number;
    customer_name: string | null;
    phone: string | null;
    wa_id: string | null;
    line_items: LineItem[];
    total_cents: number;
    currency: string | null;
    abandoned_at: string | null;
    contacted: boolean;
    status: 'open' | 'recovered' | string;
}

export type CodStatus = 'none' | 'pending' | 'confirmed' | 'declined' | string;

export interface Order {
    id: number;
    order_number: string | null;
    customer_name: string | null;
    phone: string | null;
    wa_id: string | null;
    total_cents: number;
    currency: string | null;
    financial_status: string | null;
    fulfillment_status: string | null;
    is_cod: boolean;
    cod_status: CodStatus;
    processed_at: string | null;
}

/** GET /commerce/metrics — the four headline cards + the three tab counts. */
export interface CommerceMetrics {
    window_days: number;
    currency: string | null;
    recovered_revenue_cents: number;
    recovered_count: number;
    recovery_rate: number;
    cod_confirmation_rate: number;
    cod_waiting: number;
    missing_phone: number;
    counts: { abandoned: number; orders: number; cod: number };
}

/** A cursor page — `data` plus the next cursor (null when there are no more). */
export interface CursorPage<T> {
    data: T[];
    meta?: { next_cursor?: string | null };
}

/** GET /commerce/metrics. */
export function getCommerceMetrics(): Promise<CommerceMetrics> {
    return api.get<CommerceMetrics>('/commerce/metrics');
}

/** GET /commerce/checkouts?status=open — one page of abandoned checkouts. */
export function listCheckouts(
    params: { status?: 'open' | 'recovered'; per_page?: number },
    cursor: string | undefined,
    signal?: AbortSignal,
): Promise<CursorPage<Checkout>> {
    return api.get<CursorPage<Checkout>>('/commerce/checkouts', {
        params: { status: params.status, per_page: params.per_page, cursor },
        signal,
    });
}

/** GET /commerce/orders?cod=1 — one page of orders (all, or COD only). */
export function listOrders(
    params: { cod?: boolean; per_page?: number },
    cursor: string | undefined,
    signal?: AbortSignal,
): Promise<CursorPage<Order>> {
    return api.get<CursorPage<Order>>('/commerce/orders', {
        params: { cod: params.cod ? 1 : undefined, per_page: params.per_page, cursor },
        signal,
    });
}

/** POST /checkouts/{id}/recover — send a recovery template to one checkout. */
export function recoverCheckout(id: number, body: { template: string; language: string; components: unknown[] }): Promise<unknown> {
    return api.post(`/checkouts/${id}/recover`, body);
}

/** POST /orders/{id}/cod/confirm — send the COD confirmation for one order. */
export function confirmCod(id: number, body: { template: string; language: string; components: unknown[] }): Promise<unknown> {
    return api.post(`/orders/${id}/cod/confirm`, body);
}

/** POST /commerce/backfill — queue the one-time Shopify import. */
export function backfillCommerce(): Promise<{ status: string }> {
    return api.post<{ status: string }>('/commerce/backfill', {});
}
