export interface Criteria {
    min_orders?: number;
    min_spend_cents?: number;
    tag?: string;
}

// Mirror of the backend's app/Support/Money.php decimals rule — keep in sync.
// (Intl's own fraction digits can't be trusted here: CLDR renders PKR/INR with 0
// digits, but ISO/the backend store them at 2, so cents ÷ Intl-digits mismatches.)
const ZERO_DECIMAL = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);
const THREE_DECIMAL = new Set(['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND']);

function decimalsFor(currency: string): number {
    const code = currency.toUpperCase();
    if (ZERO_DECIMAL.has(code)) return 0;
    if (THREE_DECIMAL.has(code)) return 3;
    return 2;
}

/**
 * Format a minor-unit amount in the shop's currency, using the SAME decimals rule
 * as the backend's Money helper so a stored cents value renders as the merchant
 * entered it (PKR 20000 → "PKR 200.00", JPY 200 → "¥200"), never a flat ÷100.
 */
export function formatMoney(cents: number, currency: string | null): string {
    if (!currency) return String(cents / 100);
    const decimals = decimalsFor(currency);
    const major = cents / 10 ** decimals;
    try {
        return new Intl.NumberFormat(undefined, {
            style: 'currency',
            currency,
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
        }).format(major);
    } catch {
        return `${currency} ${major.toFixed(decimals)}`;
    }
}

/** A compact, currency-aware summary of a segment's criteria, or "All opted-in". */
export function criteriaLabel(criteria: Criteria, currency: string | null): string {
    const parts: string[] = [];
    if (criteria.min_orders) parts.push(`≥ ${criteria.min_orders} orders`);
    if (criteria.min_spend_cents) parts.push(`≥ ${formatMoney(criteria.min_spend_cents, currency)}`);
    if (criteria.tag) parts.push(`tag: ${criteria.tag}`);
    return parts.length ? parts.join(' · ') : 'All opted-in';
}
