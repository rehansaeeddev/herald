import { describe, expect, it } from 'vitest';

import { checkoutName, codBadge, itemsSummary, orderName, orderNumber, recoveredCaption, whatsappBadge } from './format';

describe('itemsSummary', () => {
    it('shows "× n" only when quantity > 1 and sums the count', () => {
        const { text, count } = itemsSummary([
            { title: 'Kurta', quantity: 2 },
            { title: 'Cap', quantity: 1 },
        ]);
        expect(text).toBe('Kurta × 2, Cap');
        expect(count).toBe(3);
    });

    it('falls back to "—" with no items', () => {
        expect(itemsSummary([])).toEqual({ text: '—', count: 0 });
    });
});

describe('name fallbacks', () => {
    it('uses name, then phone, then a guest label', () => {
        expect(checkoutName({ customer_name: 'Ayesha', phone: '+92300' })).toBe('Ayesha');
        expect(checkoutName({ customer_name: null, phone: '+92300' })).toBe('+92300');
        expect(checkoutName({ customer_name: null, phone: null })).toBe('Guest shopper');
        expect(orderName({ customer_name: null, phone: null })).toBe('Guest');
        expect(orderNumber({ order_number: null })).toBe('—');
    });
});

describe('whatsappBadge', () => {
    it('reads no-phone / contacted / not-contacted', () => {
        expect(whatsappBadge({ wa_id: null, contacted: false }).label).toBe('No phone number');
        expect(whatsappBadge({ wa_id: '92300', contacted: true })).toEqual({ label: 'Reminder sent', tone: 'success' });
        expect(whatsappBadge({ wa_id: '92300', contacted: false })).toEqual({ label: 'Not contacted', tone: 'warning' });
    });
});

describe('codBadge', () => {
    it('maps each COD status', () => {
        expect(codBadge('confirmed').tone).toBe('success');
        expect(codBadge('declined').tone).toBe('critical');
        expect(codBadge('pending').label).toBe('Waiting for reply');
        expect(codBadge('none').label).toBe('Not contacted');
    });
});

describe('recoveredCaption', () => {
    it('is a plain count over the window, not a fraction', () => {
        expect(recoveredCaption(3, 3)).toBe('3 recovered · last 3 days');
    });
});
