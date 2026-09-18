/** ISO alpha-2 → country name for display (the backend sends the code). */
export function countryName(code: string | null): string {
    if (!code) return '—';
    try {
        return new Intl.DisplayNames(undefined, { type: 'region' }).of(code) ?? code;
    } catch {
        return code;
    }
}

export function consentLabel(status: string): string {
    if (status === 'subscribed') return 'Subscribed';
    if (status === 'unsubscribed') return 'Unsubscribed';
    return 'No consent';
}

export function consentTone(status: string): 'success' | 'critical' | undefined {
    if (status === 'subscribed') return 'success';
    if (status === 'unsubscribed') return 'critical';
    return undefined;
}

/** A friendly reason for a skipped import row. */
export function importReason(reason: string): string {
    switch (reason) {
        case 'invalid_phone':
            return 'not a valid phone number';
        case 'duplicate':
            return 'duplicate in the file';
        case 'missing_phone':
            return 'no phone number';
        default:
            return reason.replace(/_/g, ' ');
    }
}
