// The template lifecycle enum is part of the API contract — defined once in
// lib/endpoints/templates.ts and re-exported here for this page's consumers.
import type { TemplateStatus } from '../../lib/endpoints/templates';

export type { TemplateStatus };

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

// ---- editor ----------------------------------------------------------------

export type ButtonType = 'visit_website' | 'quick_reply' | 'copy_code' | 'call';

export interface TemplateButton {
    type: ButtonType;
    text: string;
    value?: string;
}

/** Quick-insert variables offered under the body field. */
export const INSERT_VARS: Array<{ key: string; label: string }> = [
    { key: 'first_name', label: 'First name' },
    { key: 'shop_name', label: 'Shop name' },
    { key: 'cart_items', label: 'Cart items' },
    { key: 'cart_total', label: 'Cart total' },
    { key: 'order_number', label: 'Order number' },
    { key: 'order_total', label: 'Order total' },
    { key: 'delivery_date', label: 'Delivery date' },
    { key: 'tracking_number', label: 'Tracking number' },
    { key: 'product_name', label: 'Product name' },
    { key: 'discount_code', label: 'Discount code' },
    { key: 'discount_value', label: 'Discount value' },
];

export const BUTTON_TYPE_LABEL: Record<ButtonType, string> = {
    visit_website: 'Visit website',
    quick_reply: 'Quick reply',
    copy_code: 'Copy code',
    call: 'Call phone number',
};

/** The extra value field a button type needs (null = none, e.g. quick reply). */
export const BUTTON_VALUE_FIELD: Record<ButtonType, { label: string; placeholder: string } | null> = {
    visit_website: { label: 'Link', placeholder: 'https://your-store.com' },
    call: { label: 'Phone number', placeholder: '+1 555 000 0000' },
    copy_code: { label: 'Offer code', placeholder: 'SAVE10' },
    quick_reply: null,
};

/** WhatsApp caps a template at 10 buttons. */
export const MAX_BUTTONS = 10;

export const PREVIEW_STORE_NAME = 'Your store';

/** Read-only header display labels (authoring headers is a backend roadmap item). */
export const HEADER_FORMAT_LABEL: Record<string, string> = {
    TEXT: 'Text',
    IMAGE: 'Image',
    VIDEO: 'Video',
    DOCUMENT: 'Document',
};

/** Status → the banner shown at the top of the editor. */
export const STATUS_BANNER: Record<TemplateStatus, { tone: 'success' | 'attention' | 'critical' | 'info'; body: string }> = {
    approved: { tone: 'success', body: 'This template is approved. Automations and campaigns can send it.' },
    in_review: { tone: 'attention', body: 'Meta is reviewing this template. We’ll update it here as soon as it’s approved, usually within minutes.' },
    rejected: { tone: 'critical', body: 'Meta rejected this template. Fix the issue below and submit it again.' },
    draft: { tone: 'info', body: 'This template is a draft. Submit it for review when you’re ready to send it.' },
    paused: { tone: 'attention', body: 'This template is paused and can’t be sent until it’s resumed.' },
    disabled: { tone: 'critical', body: 'This template is disabled and can’t be sent.' },
};

const SAMPLE_VARS: Record<string, string> = {
    first_name: 'Olivia',
    product_name: 'Overnight Serum',
    discount_value: '10%',
    discount_code: 'COMEBACK10',
    shop_name: 'Aurora Skin',
    order_number: '#1042',
    order_total: 'PKR 3,890',
    cart_items: 'Canvas Tote',
    cart_total: 'PKR 2,600',
    delivery_date: 'Sep 18',
    tracking_number: 'TRK123456',
};

/** A default example value for a variable (a template's saved example wins). */
export function sampleValueFor(key: string): string {
    return SAMPLE_VARS[key.toLowerCase()] ?? '';
}

/** Replace {{named}} placeholders for the preview; example values win over defaults. */
export function renderTemplateBody(body: string, values?: Record<string, string>): string {
    return body.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (whole, key: string) => {
        const k = key.toLowerCase();
        const value = values?.[k] ?? SAMPLE_VARS[k];
        return value && value.length ? value : whole;
    });
}
