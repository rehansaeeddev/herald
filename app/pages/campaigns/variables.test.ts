import { describe, expect, it } from 'vitest';

import type { TemplateSendSpec } from '../inbox/api';
import { allMapped, campaignSendable, fillBody, fixedValueProblems, previewValue, type VariableMap } from './variables';

const spec = (over: Partial<TemplateSendSpec> = {}): TemplateSendSpec => ({
    header_format: 'NONE',
    header_has_var: false,
    body_vars: [],
    buttons: [],
    ...over,
});

describe('campaignSendable', () => {
    it('allows plain + body-variable templates', () => {
        expect(campaignSendable(spec())).toBe(true);
        expect(campaignSendable(spec({ body_vars: ['first_name'] }))).toBe(true);
    });

    it('blocks media headers, dynamic header text, and button params', () => {
        expect(campaignSendable(spec({ header_format: 'IMAGE' }))).toBe(false);
        expect(campaignSendable(spec({ header_format: 'TEXT', header_has_var: true }))).toBe(false);
        expect(campaignSendable(spec({ buttons: [{ index: 0, sub_type: 'copy_code', needs_param: 'coupon' }] }))).toBe(false);
    });
});

describe('fixedValueProblems (mirror of the backend rules)', () => {
    it('is empty for a clean value', () => {
        expect(fixedValueProblems('EID20')).toEqual([]);
    });
    it('names each violation', () => {
        expect(fixedValueProblems('EID\n20')).toEqual(['line breaks']);
        expect(fixedValueProblems('EID\t20')).toEqual(['tabs']);
        expect(fixedValueProblems('EID     20')).toEqual(['runs of more than 4 spaces']);
        expect(fixedValueProblems('x'.repeat(201))).toEqual(['more than 200 characters']);
    });
});

describe('previewValue (per-recipient resolution)', () => {
    const shop = 'Demo Store';
    it('resolves contact + fixed fields', () => {
        expect(previewValue({ source: 'contact_field', field: 'first_name' }, { name: 'Ali Ahmed' }, shop, 'there')).toBe('Ali');
        expect(previewValue({ source: 'contact_field', field: 'full_name' }, { name: 'Ali Ahmed' }, shop, 'there')).toBe('Ali Ahmed');
        expect(previewValue({ source: 'contact_field', field: 'shop_name' }, { name: 'Ali' }, shop, 'there')).toBe('Demo Store');
        expect(previewValue({ source: 'fixed', value: 'EID20' }, { name: 'Ali' }, shop, 'there')).toBe('EID20');
    });
    it('falls back on empty / phone / placeholder names', () => {
        for (const name of [null, '', '   ', '+92 300 1234567', 'Customer']) {
            expect(previewValue({ source: 'contact_field', field: 'first_name' }, { name }, shop, 'there')).toBe('there');
        }
    });
});

describe('allMapped + fillBody', () => {
    it('requires every body var to have a usable entry', () => {
        const mapping: VariableMap = { a: { source: 'contact_field', field: 'first_name' }, b: { source: 'fixed', value: '' } };
        expect(allMapped(['a', 'b'], mapping)).toBe(false);
        mapping.b = { source: 'fixed', value: 'EID20' };
        expect(allMapped(['a', 'b'], mapping)).toBe(true);
    });

    it('fills the preview body in order', () => {
        const body = 'Hi {{first_name}}, use {{code}}';
        const mapping: VariableMap = {
            first_name: { source: 'contact_field', field: 'first_name' },
            code: { source: 'fixed', value: 'EID20' },
        };
        expect(fillBody(body, ['first_name', 'code'], mapping, { name: 'Ali Ahmed' }, 'Demo', 'there')).toBe('Hi Ali, use EID20');
    });
});
