import type { Checkout, LineItem, Order } from '../../lib/endpoints/commerce';

export type BadgeTone = 'success' | 'info' | 'warning' | 'critical' | undefined;

/** "Kurta × 2, Cap" + the total item count, from a checkout's line items. */
export function itemsSummary(items: LineItem[]): { text: string; count: number } {
    const list = items ?? [];
    const count = list.reduce((n, li) => n + (li.quantity || 1), 0);
    const text = list.map((li) => (li.quantity > 1 ? `${li.title} × ${li.quantity}` : li.title)).join(', ');
    return { text: text || '—', count };
}

/** Display name for an abandoned-checkout row (never blank). */
export function checkoutName(c: Pick<Checkout, 'customer_name' | 'phone'>): string {
    return c.customer_name || c.phone || 'Guest shopper';
}

/** Display name for an order row. */
export function orderName(o: Pick<Order, 'customer_name' | 'phone'>): string {
    return o.customer_name || o.phone || 'Guest';
}

/** Order number, or "—" when Shopify sent none. */
export function orderNumber(o: Pick<Order, 'order_number'>): string {
    return o.order_number || '—';
}

/** The WhatsApp-column badge on the Abandoned tab. */
export function whatsappBadge(c: Pick<Checkout, 'wa_id' | 'contacted'>): { label: string; tone: BadgeTone } {
    if (!c.wa_id) return { label: 'No phone number', tone: undefined };
    if (c.contacted) return { label: 'Reminder sent', tone: 'success' };
    return { label: 'Not contacted', tone: 'warning' };
}

/** The COD-status badge on the Cash-on-delivery tab. */
export function codBadge(status: string): { label: string; tone: BadgeTone } {
    switch (status) {
        case 'confirmed':
            return { label: 'Confirmed', tone: 'success' };
        case 'declined':
            return { label: 'Declined', tone: 'critical' };
        case 'pending':
            return { label: 'Waiting for reply', tone: 'warning' };
        default:
            return { label: 'Not contacted', tone: undefined };
    }
}

/**
 * "3 recovered · last 3 days" — an honest count, not the original's base-mixing
 * "3 of 12 carts" fraction (which counted recovered one way and the total
 * another). The rate card carries the real recovery percentage.
 */
export function recoveredCaption(count: number, windowDays: number): string {
    return `${count} recovered · last ${windowDays} days`;
}
