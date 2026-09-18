import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, api, newIdempotencyKey, paginate } from './api';
import { queryClient } from './queryClient';

/** Build a Response; JSON-encodes objects, null body for 204/empty. */
function res(status: number, body?: unknown, headers: Record<string, string> = {}): Response {
    if (status === 204 || body === undefined) {
        return new Response(null, { status, headers });
    }
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json', ...headers },
    });
}

/** Assert a request rejects, and hand back the ApiError for further checks. */
async function rejects(promise: Promise<unknown>): Promise<ApiError> {
    return promise.then(
        () => {
            throw new Error('expected the request to reject');
        },
        (error) => error as ApiError,
    );
}

/** A fetch that never resolves until its signal aborts (timeout/abort tests). */
function hangingFetch() {
    return vi.fn((_url: string, init: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
            const signal = init.signal as AbortSignal;
            signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
        });
    });
}

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('apiFetch — success + bodies', () => {
    it('returns parsed JSON on 2xx and targets /api/herald', async () => {
        const fetchMock = vi.fn().mockResolvedValue(res(200, { ok: true, n: 3 }));
        vi.stubGlobal('fetch', fetchMock);

        const data = await api.get<{ ok: boolean; n: number }>('/ping');

        expect(data).toEqual({ ok: true, n: 3 });
        expect(fetchMock).toHaveBeenCalledOnce();
        expect(fetchMock.mock.calls[0][0]).toBe('/api/herald/ping');
    });

    it('treats 204 and an empty body as undefined (no parse error)', async () => {
        const fetchMock = vi.fn().mockResolvedValueOnce(res(204)).mockResolvedValueOnce(res(200));
        vi.stubGlobal('fetch', fetchMock);

        await expect(api.del('/contacts/1')).resolves.toBeUndefined();
        await expect(api.get('/empty')).resolves.toBeUndefined();
    });

    it('serialises a JSON body and sets Content-Type', async () => {
        const fetchMock = vi.fn().mockResolvedValue(res(200, { ok: true }));
        vi.stubGlobal('fetch', fetchMock);

        await api.post('/x', { a: 1 });

        const init = fetchMock.mock.calls[0][1];
        expect(JSON.parse(init.body)).toEqual({ a: 1 });
        expect(init.headers['Content-Type']).toBe('application/json');
    });
});

describe('ApiError parsing — both 422 shapes + non-JSON', () => {
    it('parses a Laravel validation 422 into fieldErrors', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(422, { message: 'Invalid', errors: { name: ['Required'] } })));

        const err = await rejects(api.post('/x', {}));

        expect(err).toBeInstanceOf(ApiError);
        expect(err.isValidation).toBe(true);
        expect(err.fieldErrors).toEqual({ name: ['Required'] });
        expect(err.code).toBeUndefined();
    });

    it('parses a domain 422 into code + field', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(422, { code: 'bad_range', message: 'Bad range', field: 'from' })));

        const err = await rejects(api.get('/dashboard/metrics'));

        expect(err.code).toBe('bad_range');
        expect(err.field).toBe('from');
        expect(err.fieldErrors).toBeUndefined();
    });

    it('exposes the full parsed body on a domain error (e.g. warnings)', async () => {
        const warnings = [{ code: 'template_in_use', used_by: { automations: ['A'], campaigns: [] } }];
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(409, { code: 'template_delete_confirm', message: 'Confirm', warnings })));

        const err = await rejects(api.del('/templates/1'));

        expect(err.code).toBe('template_delete_confirm');
        expect((err.body as { warnings?: unknown }).warnings).toEqual(warnings);
    });

    it('falls back to a generic ApiError for a non-JSON (HTML) body', async () => {
        const html = new Response('<html>502 Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } });
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(html));

        const err = await rejects(api.get('/x'));

        expect(err).toBeInstanceOf(ApiError);
        expect(err.status).toBe(502);
        expect(err.code).toBeUndefined();
        expect(err.message).toContain('502');
    });
});

describe('reauth is keyed on code, not status', () => {
    it('flags a 409 reauth_required as reauth', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(409, { code: 'reauth_required', message: 'Reconnect' })));

        const err = await rejects(api.post('/inbox/1/messages', {}));

        expect(err.status).toBe(409);
        expect(err.isReauth).toBe(true);
    });

    it('does NOT flag a 409 number_taken as reauth', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(409, { code: 'number_taken', message: 'Taken' })));

        const err = await rejects(api.post('/connection', {}));

        expect(err.status).toBe(409);
        expect(err.isReauth).toBe(false);
    });
});

describe('401 retry + idempotency', () => {
    it('retries a 401 once, then throws session_lost', async () => {
        const fetchMock = vi.fn().mockResolvedValueOnce(res(401, { message: 'Unauthorized' })).mockResolvedValueOnce(res(401, { message: 'Unauthorized' }));
        vi.stubGlobal('fetch', fetchMock);

        const err = await rejects(api.get('/inbox'));

        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(err.isSessionLost).toBe(true);
        expect(err.code).toBe('session_lost');
    });

    it('recovers when the 401 retry succeeds', async () => {
        const fetchMock = vi.fn().mockResolvedValueOnce(res(401, { message: 'Unauthorized' })).mockResolvedValueOnce(res(200, { ok: true }));
        vi.stubGlobal('fetch', fetchMock);

        await expect(api.get('/inbox')).resolves.toEqual({ ok: true });
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('reuses the same client_message_id across a retried send', async () => {
        const fetchMock = vi.fn().mockResolvedValueOnce(res(401, { message: 'Unauthorized' })).mockResolvedValueOnce(res(200, { id: 'm1' }));
        vi.stubGlobal('fetch', fetchMock);

        const key = newIdempotencyKey();
        await api.post('/inbox/1/messages', { type: 'text', text: 'hi', client_message_id: key });

        expect(fetchMock).toHaveBeenCalledTimes(2);
        const bodies = fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body));
        expect(bodies[0].client_message_id).toBe(key);
        expect(bodies[1].client_message_id).toBe(key);
    });
});

describe('429 handling — seconds, HTTP date, cap', () => {
    it('retries once when Retry-After (seconds) is within the cap', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(res(429, { code: 'rate_limited', message: 'Slow' }, { 'Retry-After': '0' }))
            .mockResolvedValueOnce(res(200, { ok: true }));
        vi.stubGlobal('fetch', fetchMock);

        await expect(api.get('/templates')).resolves.toEqual({ ok: true });
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('surfaces (no retry) when Retry-After exceeds the cap', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(429, { code: 'rate_limited', message: 'Slow' }, { 'Retry-After': '120' })));

        const err = await rejects(api.get('/templates'));

        expect(err.status).toBe(429);
        expect(err.retryAfter).toBe(120);
    });

    it('parses an HTTP-date Retry-After (past date → immediate retry)', async () => {
        const past = new Date(Date.now() - 1000).toUTCString();
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(res(429, { code: 'rate_limited', message: 'Slow' }, { 'Retry-After': past }))
            .mockResolvedValueOnce(res(200, { ok: true }));
        vi.stubGlobal('fetch', fetchMock);

        await expect(api.get('/templates')).resolves.toEqual({ ok: true });
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('surfaces an HTTP-date Retry-After beyond the cap', async () => {
        const future = new Date(Date.now() + 120_000).toUTCString();
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(res(429, { code: 'rate_limited', message: 'Slow' }, { 'Retry-After': future })));

        const err = await rejects(api.get('/templates'));

        expect(err.retryAfter).toBeGreaterThan(30);
    });
});

describe('timeout + caller abort', () => {
    it('times out with a distinct code and does not retry', async () => {
        const fetchMock = hangingFetch();
        vi.stubGlobal('fetch', fetchMock);

        const err = await rejects(api.get('/slow', { timeoutMs: 20 }));

        expect(err).toBeInstanceOf(ApiError);
        expect(err.isTimeout).toBe(true);
        expect(fetchMock).toHaveBeenCalledOnce();
    });

    it('propagates a caller abort untouched (not an ApiError, no retry)', async () => {
        const controller = new AbortController();
        const fetchMock = hangingFetch();
        vi.stubGlobal('fetch', fetchMock);

        const pending = api.get('/x', { signal: controller.signal }).catch((error: unknown) => error);
        controller.abort();
        const err = await pending;

        expect(err).not.toBeInstanceOf(ApiError);
        expect((err as Error).name).toBe('AbortError');
        expect(fetchMock).toHaveBeenCalledOnce();
    });
});

describe('paginate — cursor loop guard + cap', () => {
    it('stops when a cursor repeats (Laravel meta.next_cursor shape)', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce(res(200, { data: [1, 2], meta: { next_cursor: 'c1' } }))
            .mockResolvedValueOnce(res(200, { data: [3], meta: { next_cursor: 'c1' } }));
        vi.stubGlobal('fetch', fetchMock);

        const items = await paginate<number>('/contacts');

        expect(items).toEqual([1, 2, 3]);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('honours the page cap', async () => {
        const fetchMock = vi.fn(() => Promise.resolve(res(200, { data: ['x'], next_cursor: Math.random().toString() })));
        vi.stubGlobal('fetch', fetchMock);

        const items = await paginate<string>('/contacts', { cap: 3 });

        expect(fetchMock).toHaveBeenCalledTimes(3);
        expect(items).toHaveLength(3);
    });
});

describe('queryClient retry policy', () => {
    it('retries 5xx but not 4xx, reauth, or timeouts', () => {
        const retry = queryClient.getDefaultOptions().queries?.retry as (n: number, e: unknown) => boolean;

        expect(retry(0, new ApiError({ status: 422, message: 'x' }))).toBe(false);
        expect(retry(0, new ApiError({ status: 409, code: 'reauth_required', message: 'x' }))).toBe(false);
        expect(retry(0, new ApiError({ status: 0, code: 'timeout', message: 'x' }))).toBe(false);
        expect(retry(0, new ApiError({ status: 500, message: 'x' }))).toBe(true);
        expect(retry(2, new ApiError({ status: 500, message: 'x' }))).toBe(false);
    });
});
