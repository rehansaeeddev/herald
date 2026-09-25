/** The settings categories, in Shopify-nav order. `icon` is an s-icon type. */
export interface CategoryMeta {
    key: string;
    label: string;
    icon: string;
}

export const CATEGORIES: CategoryMeta[] = [
    { key: 'general', label: 'General', icon: 'store' },
    { key: 'whatsapp', label: 'WhatsApp', icon: 'chat' },
    { key: 'sending', label: 'Sending', icon: 'send' },
    { key: 'consent', label: 'Customer consent', icon: 'person' },
    { key: 'assistant', label: 'AI assistant', icon: 'chat' },
    { key: 'billing', label: 'Plan and billing', icon: 'credit-card' },
    { key: 'data', label: 'Data and privacy', icon: 'lock' },
    { key: 'resources', label: 'Resources', icon: 'clipboard' },
];

export const DEFAULT_CATEGORY = 'general';

export function categoryMeta(key: string | undefined): CategoryMeta | undefined {
    return CATEGORIES.find((category) => category.key === key);
}
