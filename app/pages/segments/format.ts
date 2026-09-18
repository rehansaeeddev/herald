import { formatMoney } from '../../lib/money';

export interface Criteria {
    min_orders?: number;
    min_spend_cents?: number;
    tag?: string;
}

/** A compact, currency-aware summary of a segment's criteria, or "All opted-in". */
export function criteriaLabel(criteria: Criteria, currency: string | null): string {
    const parts: string[] = [];
    if (criteria.min_orders) parts.push(`≥ ${criteria.min_orders} orders`);
    if (criteria.min_spend_cents) parts.push(`≥ ${formatMoney(criteria.min_spend_cents, currency)}`);
    if (criteria.tag) parts.push(`tag: ${criteria.tag}`);
    return parts.length ? parts.join(' · ') : 'All opted-in';
}
