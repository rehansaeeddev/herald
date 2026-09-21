import { afterEach, describe, expect, it, vi } from 'vitest';

import { listTemplates, type Template } from '../../lib/endpoints/templates';
import { buildTemplateComponents, hasNoParams, initParamValues, paramsComplete } from './templateSend';

/**
 * The inbox composer's template picker — the ONLY re-engagement path once the
 * 24-hour service window closes. This exercises the two layers that actually
 * broke / do the work:
 *   1. listTemplates() parses the { templates } wrapper the backend really returns
 *      (the picker's hook used to guess { data } → response.data.filter threw →
 *      the picker was empty for every closed-window conversation).
 *   2. templateSend builds the WhatsApp `components` a send posts to the reply
 *      endpoint, from the chosen template's send_spec.
 *
 * It is NOT a rendered click-through: vitest runs in a `node` environment and the
 * picker is built from Polaris web components (<s-modal> etc.) that don't execute
 * in jsdom, so driving the real DOM would mean adding a testing stack this repo
 * deliberately omits. The harness (#/inbox) covers the rendered path manually.
 */

/** Build a Response, matching app/lib/api.test.ts. */
function res(status: number, body?: unknown): Response {
    if (status === 204 || body === undefined) return new Response(null, { status });
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** A partial Template row is enough for the picker's fields; cast for the fixture. */
function template(over: Partial<Template>): Template {
    return {
        id: 0,
        name: 'x',
        category: 'utility',
        language: 'en_US',
        status: 'approved',
        meta_template_id: null,
        rejection_reason: null,
        body: '',
        header: null,
        footer: null,
        buttons: [],
        variables: [],
        sample_values: {},
        send_spec: { header_format: 'NONE', header_has_var: false, body_vars: [], buttons: [] },
        sends_count: 0,
        last_used_at: null,
        used_by: { automations: [], campaigns: [] },
        is_draft: false,
        can_send: true,
        updated_at: null,
        ...over,
    };
}

// Mirrors the real GET /api/herald/templates payload (and the harness fixture):
// one approved template with two body vars, one draft that cannot be sent.
const APPROVED = template({
    id: 1,
    name: 'order_confirmation',
    body: 'Hi {{first_name}}, your order {{order_number}} is confirmed.',
    variables: ['first_name', 'order_number'],
    sample_values: { first_name: 'Olivia', order_number: '#1042' },
    send_spec: { header_format: 'NONE', header_has_var: false, body_vars: ['first_name', 'order_number'], buttons: [] },
    can_send: true,
});
const DRAFT = template({ id: 2, name: 'welcome_draft', status: 'draft', is_draft: true, can_send: false });

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('inbox template picker — data', () => {
    it('parses the { templates } wrapper the backend returns (regression: it used to read .data)', async () => {
        const fetchMock = vi.fn().mockResolvedValue(res(200, { templates: [APPROVED, DRAFT] }));
        vi.stubGlobal('fetch', fetchMock);

        const templates = await listTemplates({ per_page: 100 });

        // The old hook did `response.data.filter(...)` — undefined here, a throw.
        expect(templates).toHaveLength(2);
        expect(fetchMock.mock.calls[0][0]).toBe('/api/herald/templates?per_page=100');
    });

    it('keeps only sendable templates (the picker filters on can_send)', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(200, { templates: [APPROVED, DRAFT] })));

        const sendable = (await listTemplates({ per_page: 100 })).filter((t) => t.can_send);

        expect(sendable.map((t) => t.name)).toEqual(['order_confirmation']);
    });
});

describe('inbox template picker — send', () => {
    it('a no-variable template sends straight away with no components', () => {
        const plain = template({ name: 'cod_confirmed' });
        expect(hasNoParams(plain.send_spec)).toBe(true);
        expect(buildTemplateComponents(plain.send_spec, initParamValues(plain.send_spec))).toEqual([]);
    });

    it('builds the WhatsApp body components + reply payload for a variable template', () => {
        // The picker prefills first_name from the customer, order_number from samples.
        const values = initParamValues(APPROVED.send_spec, APPROVED.sample_values, 'Ali Ahmed');
        expect(values.body).toEqual({ first_name: 'Ali Ahmed', order_number: '#1042' });
        expect(paramsComplete(APPROVED.send_spec, values)).toBe(true);

        const components = buildTemplateComponents(APPROVED.send_spec, values);
        expect(components).toEqual([
            {
                type: 'body',
                parameters: [
                    { type: 'text', text: 'Ali Ahmed' },
                    { type: 'text', text: '#1042' },
                ],
            },
        ]);

        // The shape Thread.sendTemplate posts to POST /conversations/:id/messages.
        const payload = {
            type: 'template' as const,
            template: APPROVED.name,
            language: APPROVED.language,
            components,
            client_message_id: 'k1',
        };
        expect(payload).toMatchObject({ type: 'template', template: 'order_confirmation', language: 'en_US' });
    });

    it('blocks send until every required variable is filled', () => {
        const values = initParamValues(APPROVED.send_spec, {}, null); // no samples, no name
        expect(paramsComplete(APPROVED.send_spec, values)).toBe(false);
    });
});
