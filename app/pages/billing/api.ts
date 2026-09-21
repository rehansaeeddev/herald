import { useMutation, useQuery } from '@tanstack/react-query';

import { getBilling, startSubscription } from '../../lib/endpoints/billing';

export type { BillingState, BillingPlan } from '../../lib/endpoints/billing';

/** Plans + current subscription + usage. */
export function useBilling() {
    return useQuery({ queryKey: ['billing'], queryFn: () => getBilling() });
}

/** Start a subscription — resolves to Shopify's confirmation URL. */
export function useSubscribe() {
    return useMutation({
        mutationFn: (plan: string) => startSubscription(plan),
    });
}
