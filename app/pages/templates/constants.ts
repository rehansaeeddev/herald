export type TemplateStatus = 'draft' | 'in_review' | 'approved' | 'rejected' | 'paused' | 'disabled';

/** Status → badge label + tone. Neutral (no tone) for draft. */
export const STATUS_META: Record<TemplateStatus, { label: string; tone?: 'success' | 'attention' | 'critical' }> = {
    approved: { label: 'Approved', tone: 'success' },
    in_review: { label: 'In review', tone: 'attention' },
    rejected: { label: 'Rejected', tone: 'critical' },
    draft: { label: 'Draft' },
    paused: { label: 'Paused', tone: 'attention' },
    disabled: { label: 'Disabled', tone: 'critical' },
};

/** The tabs across the top: All + one per status. `null` = no filter. */
export const STATUS_TABS: Array<{ label: string; status: TemplateStatus | null }> = [
    { label: 'All', status: null },
    { label: 'Approved', status: 'approved' },
    { label: 'In review', status: 'in_review' },
    { label: 'Rejected', status: 'rejected' },
    { label: 'Drafts', status: 'draft' },
];

// Backend stores category/language as their real values, so the form sends those
// (the original sent display labels like "Marketing"/"English", which Meta rejects).
export const CATEGORY_OPTIONS = [
    { value: 'marketing', label: 'Marketing' },
    { value: 'utility', label: 'Utility' },
    { value: 'authentication', label: 'Authentication' },
];

export const LANGUAGE_OPTIONS = [
    { value: 'en_US', label: 'English (US)' },
    { value: 'en_GB', label: 'English (UK)' },
    { value: 'ur', label: 'Urdu' },
    { value: 'ar', label: 'Arabic' },
    { value: 'es', label: 'Spanish' },
];

/** Distinct {{variable}} names in a body, in order of first appearance. */
export function extractVariables(body: string): string[] {
    const out: string[] = [];
    const re = /\{\{\s*([a-z0-9_]+)\s*\}\}/gi;
    let match: RegExpExecArray | null;
    while ((match = re.exec(body)) !== null) {
        const key = match[1].toLowerCase();
        if (!out.includes(key)) out.push(key);
    }
    return out;
}
