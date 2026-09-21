// Mirror of the backend's app/Support/Money.php decimals rule — keep in sync.
// Intl's own fraction digits can't be trusted for the cents→major conversion:
// CLDR renders PKR/INR with 0 digits, but ISO/the backend store them at 2, so a
// stored cents value would render 100× off. We use the ISO rule and only let Intl
// pick the symbol/grouping.
const ZERO_DECIMAL = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);
const THREE_DECIMAL = new Set(['BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND']);

export function currencyDecimals(currency: string): number {
    const code = currency.toUpperCase();
    if (ZERO_DECIMAL.has(code)) return 0;
    if (THREE_DECIMAL.has(code)) return 3;
    return 2;
}

/** Format a minor-unit amount in the shop's currency, using the backend's decimals rule. */
export function formatMoney(cents: number, currency: string | null): string {
    if (!currency) return String(cents / 100);
    const decimals = currencyDecimals(currency);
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
