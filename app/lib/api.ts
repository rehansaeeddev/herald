/**
 * Herald API transport — a thin wrapper over fetch for the Laravel API at
 * /api/herald/*. Deliberately React-free; TanStack Query (queryClient.ts) is the
 * caching layer on top, and both share this.
 *
 * Same-origin only: every request uses a relative URL so App Bridge injects the
 * Shopify session token (Authorization: Bearer …) automatically. Never call an
 * absolute URL from here — that drops the token.
 */
import { notifyApiSuccess, reportApiError } from './reauth';

const API_BASE = '/api/herald';
const DEFAULT_TIMEOUT_MS = 30_000;
const BULK_TIMEOUT_MS = 60_000;
const RETRY_AFTER_CAP_S = 30;

export interface ApiErrorInit {
    status: number;
    message: string;
    code?: string;
    field?: string;
    fieldErrors?: Record<string, string[]>;
    retryAfter?: number;
    /** The parsed JSON error body, for callers that need extra fields (e.g. `warnings`). */
    body?: unknown;
}

/**
 * A typed error for every non-2xx (and transport failure). Reauth and session
 * loss are identified by `code`, never by status — a 409 is `reauth_required`
 * OR `number_taken`, so status alone would misfire.
 */
export class ApiError extends Error {
    readonly status: number;
    readonly code?: string;
    readonly field?: string;
    readonly fieldErrors?: Record<string, string[]>;
    readonly retryAfter?: number;
    readonly body?: unknown;

    constructor(init: ApiErrorInit) {
        super(init.message);
        this.name = 'ApiError';
        this.status = init.status;
        this.code = init.code;
        this.field = init.field;
        this.fieldErrors = init.fieldErrors;
        this.retryAfter = init.retryAfter;
        this.body = init.body;
    }

    /** The connection needs re-authorising (code reauth_required, a 409). */
    get isReauth(): boolean {
        return this.code === 'reauth_required';
    }

    /** The session token itself is gone (two 401s) — the shell reloads once. */
    get isSessionLost(): boolean {
        return this.code === 'session_lost';
    }

    /** The request exceeded its timeout (distinct from a network error). */
    get isTimeout(): boolean {
        return this.code === 'timeout';
    }

    /** A 422 — carries either Laravel field errors or a domain code. */
    get isValidation(): boolean {
        return this.status === 422;
    }
}

export interface ApiRequestOptions {
    method?: string;
    body?: unknown;
    params?: Record<string, string | number | boolean | null | undefined>;
    headers?: Record<string, string>;
    signal?: AbortSignal;
    /** Per-request timeout; defaults to 30s (60s for paginate/bulk reads). */
    timeoutMs?: number;
    /** API prefix; defaults to /api/herald. Set to /api/ai for the AI surface.
     *  Must stay a relative path so App Bridge keeps injecting the session token. */
    base?: string;
}

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    try {
        const result = await requestWithRetries<T>(path, options);
        notifyApiSuccess();
        return result;
    } catch (error) {
        if (error instanceof ApiError) {
            reportApiError(error);
        }
        throw error;
    }
}

async function requestWithRetries<T>(path: string, options: ApiRequestOptions): Promise<T> {
    let retried401 = false;
    let retried429 = false;

    for (;;) {
        const response = await doFetch(path, options);

        if (response.ok) {
            return (await parseBody(response)) as T;
        }

        const error = await toApiError(response);

        // 401: the session-token middleware rejected an expired/absent token
        // before any business logic ran, so a single retry (App Bridge mints a
        // fresh token on the new fetch) is safe for reads and writes alike.
        if (response.status === 401 && !retried401) {
            retried401 = true;
            continue;
        }
        if (response.status === 401) {
            throw new ApiError({ status: 401, code: 'session_lost', message: 'Your session has expired.' });
        }

        // 429: retry once, but only if the server's wait is within the cap.
        if (response.status === 429 && !retried429) {
            const waitSeconds = retryAfterSeconds(response, error);
            if (waitSeconds !== null && waitSeconds <= RETRY_AFTER_CAP_S) {
                retried429 = true;
                await delay(waitSeconds * 1000, options.signal);
                continue;
            }
            throw new ApiError({ ...toInit(error), retryAfter: waitSeconds ?? error.retryAfter });
        }

        throw error;
    }
}

async function doFetch(path: string, options: ApiRequestOptions): Promise<Response> {
    const url = (options.base ?? API_BASE) + path + buildQuery(options.params);
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

    const timeoutController = new AbortController();
    const timer = setTimeout(() => timeoutController.abort(), timeoutMs);
    const signal = combineSignals(options.signal, timeoutController.signal);

    try {
        return await fetch(url, {
            method: options.method ?? 'GET',
            headers: buildHeaders(options),
            body: encodeBody(options.body),
            signal,
        });
    } catch (error) {
        // A caller abort is intentional: propagate it untouched, never retried.
        if (options.signal?.aborted) {
            throw error;
        }
        // Our own timeout fired — a distinct code so the UI can say "took too
        // long" rather than "network error". Timeouts never trigger a retry.
        if (timeoutController.signal.aborted) {
            throw new ApiError({ status: 0, code: 'timeout', message: 'The request took too long.' });
        }
        throw new ApiError({ status: 0, code: 'network_error', message: 'Could not reach the server.' });
    } finally {
        clearTimeout(timer);
    }
}

/** 204 and any empty body are `undefined` (typed as void at the call site). */
async function parseBody(response: Response): Promise<unknown> {
    if (response.status === 204) {
        return undefined;
    }
    const text = await response.text();
    if (text.trim() === '') {
        return undefined;
    }
    return JSON.parse(text);
}

/**
 * Build an ApiError from a failed response, tolerating both 422 shapes and a
 * non-JSON body (an nginx 502, the shell's 503 HTML) — the latter falls back to
 * a generic error carrying the status, never a JSON parse exception.
 */
async function toApiError(response: Response): Promise<ApiError> {
    const status = response.status;
    const raw = await response.text();

    let body: unknown = null;
    if (raw.trim() !== '') {
        try {
            body = JSON.parse(raw);
        } catch {
            body = null; // HTML / plain-text error page
        }
    }

    if (body !== null && typeof body === 'object') {
        const record = body as Record<string, unknown>;

        // Laravel validation: { message, errors: { field: [msg, …] } }
        if (record.errors !== null && typeof record.errors === 'object' && !Array.isArray(record.errors)) {
            return new ApiError({
                status,
                message: typeof record.message === 'string' ? record.message : 'The submitted data was invalid.',
                fieldErrors: record.errors as Record<string, string[]>,
            });
        }

        // Domain error: { code, message, field?, retry_after?, … }
        if (typeof record.code === 'string') {
            return new ApiError({
                status,
                code: record.code,
                message: typeof record.message === 'string' ? record.message : record.code,
                field: typeof record.field === 'string' ? record.field : undefined,
                retryAfter: typeof record.retry_after === 'number' ? record.retry_after : undefined,
                body: record,
            });
        }

        if (typeof record.message === 'string') {
            return new ApiError({ status, message: record.message });
        }
    }

    return new ApiError({ status, message: `Request failed (${status}).` });
}

/** Seconds to wait from Retry-After (numeric seconds OR an HTTP date) or a JSON retry_after. */
function retryAfterSeconds(response: Response, error: ApiError): number | null {
    const header = response.headers.get('Retry-After');
    if (header) {
        const asSeconds = Number(header);
        if (Number.isFinite(asSeconds)) {
            return Math.max(0, Math.floor(asSeconds));
        }
        const asDate = Date.parse(header);
        if (!Number.isNaN(asDate)) {
            return Math.max(0, Math.ceil((asDate - Date.now()) / 1000));
        }
    }
    if (typeof error.retryAfter === 'number') {
        return Math.max(0, error.retryAfter);
    }
    return null;
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(signal.reason);
            return;
        }
        const timer = setTimeout(resolve, ms);
        signal?.addEventListener(
            'abort',
            () => {
                clearTimeout(timer);
                reject(signal.reason);
            },
            { once: true },
        );
    });
}

function combineSignals(caller: AbortSignal | undefined, timeout: AbortSignal): AbortSignal {
    if (!caller) {
        return timeout;
    }
    const anyFn = (AbortSignal as unknown as { any?: (signals: AbortSignal[]) => AbortSignal }).any;
    if (typeof anyFn === 'function') {
        return anyFn([caller, timeout]);
    }
    const controller = new AbortController();
    const link = (signal: AbortSignal) => {
        if (signal.aborted) {
            controller.abort(signal.reason);
            return;
        }
        signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true });
    };
    link(caller);
    link(timeout);
    return controller.signal;
}

function buildHeaders(options: ApiRequestOptions): Record<string, string> {
    const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
    // FormData sets its own multipart Content-Type (with the boundary); leave it.
    if (options.body !== undefined && !(options.body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
    }
    return headers;
}

/** FormData goes through untouched; everything else is JSON-encoded. */
function encodeBody(body: unknown): BodyInit | undefined {
    if (body === undefined) return undefined;
    if (body instanceof FormData) return body;
    return JSON.stringify(body);
}

function buildQuery(params?: ApiRequestOptions['params']): string {
    if (!params) {
        return '';
    }
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null) {
            search.append(key, String(value));
        }
    }
    const query = search.toString();
    return query ? `?${query}` : '';
}

function toInit(error: ApiError): ApiErrorInit {
    return {
        status: error.status,
        message: error.message,
        code: error.code,
        field: error.field,
        fieldErrors: error.fieldErrors,
        retryAfter: error.retryAfter,
    };
}

/**
 * A fresh idempotency key for one user action. Generate it at the CALL SITE (the
 * click handler) and pass it as a mutation variable so every retry — the
 * transport retries above, or any at the query layer — reuses the SAME key. The
 * backend stores it as `client_message_id` and returns the original result on a
 * repeat, so a retried send never goes out twice.
 */
export function newIdempotencyKey(): string {
    return crypto.randomUUID();
}

export interface CursorPage<T> {
    data: T[];
    // Laravel resource collections put the cursor under `meta`; some plain
    // endpoints put it at the top level. Read either.
    next_cursor?: string | null;
    meta?: { next_cursor?: string | null };
}

/**
 * Walk a cursor-paginated endpoint and collect every item. Stops when the server
 * reports no next cursor, when a cursor repeats (guards a backend that loops), or
 * at `cap` pages (default 20). Uses a longer default timeout — bulk reads are slow.
 */
export async function paginate<T>(
    path: string,
    options: ApiRequestOptions & { cap?: number; cursorParam?: string } = {},
): Promise<T[]> {
    const cap = options.cap ?? 20;
    const cursorParam = options.cursorParam ?? 'cursor';
    const items: T[] = [];
    const seen = new Set<string>();
    let cursor: string | undefined;

    for (let page = 0; page < cap; page++) {
        const result = await apiFetch<CursorPage<T>>(path, {
            ...options,
            method: 'GET',
            timeoutMs: options.timeoutMs ?? BULK_TIMEOUT_MS,
            params: { ...options.params, [cursorParam]: cursor },
        });

        if (Array.isArray(result.data)) {
            items.push(...result.data);
        }

        const next = (result.meta?.next_cursor ?? result.next_cursor) ?? undefined;
        if (!next || seen.has(next)) {
            break;
        }
        seen.add(next);
        cursor = next;
    }

    return items;
}

export const api = {
    get: <T>(path: string, options?: ApiRequestOptions) => apiFetch<T>(path, { ...options, method: 'GET' }),
    post: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
        apiFetch<T>(path, { ...options, method: 'POST', body }),
    patch: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
        apiFetch<T>(path, { ...options, method: 'PATCH', body }),
    put: <T>(path: string, body?: unknown, options?: ApiRequestOptions) =>
        apiFetch<T>(path, { ...options, method: 'PUT', body }),
    del: <T = void>(path: string, options?: ApiRequestOptions) =>
        apiFetch<T>(path, { ...options, method: 'DELETE' }),
    paginate,
};
