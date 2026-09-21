/**
 * Billing API — mirrors BillingController (backend). Plans come from the server's
 * config (empty until pricing is set); the page renders an honest empty state then.
 */
import { api } from '../api';

export interface BillingPlan {
    key: string;
    name: string;
    amount: number;
    currency: string;
    /** EVERY_30_DAYS | ANNUAL */
    interval: string;
    trial_days: number;
    conversation_limit: number | null;
}

export interface BillingState {
    plans: BillingPlan[];
    current: { plan: string | null; status: string | null };
    usage: { conversations_this_month: number };
    test: boolean;
}

/** GET /billing — plans + the shop's current subscription + usage. */
export function getBilling(): Promise<BillingState> {
    return api.get<BillingState>('/billing');
}

/** POST /billing/subscribe — start a subscription; returns Shopify's confirmation URL. */
export function startSubscription(plan: string): Promise<{ confirmation_url: string }> {
    return api.post<{ confirmation_url: string }>('/billing/subscribe', { plan });
}
