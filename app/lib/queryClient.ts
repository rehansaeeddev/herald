/**
 * TanStack Query setup — the caching / dedup / refetch layer over apiFetch.
 *
 * Forms rule (for the page port): a form initialises from query data ONCE
 * (e.g. `useState(() => data)` or keyed `defaultValues`), never by syncing on
 * every render. A window-focus refetch must never reset a field the merchant is
 * mid-edit. Treat this as a rule, not a later bug.
 */
import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

/** Stale windows. Cheap/live data uses DEFAULT; expensive rollups use SLOW. */
export const STALE_MS = {
    DEFAULT: 30_000,
    /** Dashboard metrics, activity feed — heavier, tolerate a longer window. */
    SLOW: 60_000,
} as const;

function retryQuery(failureCount: number, error: unknown): boolean {
    if (error instanceof ApiError) {
        // 4xx are deterministic (validation, reauth, not-found) — never retry.
        if (error.status >= 400 && error.status < 500) {
            return false;
        }
        // A timeout / reauth / session-loss won't be fixed by hammering it.
        if (error.isTimeout || error.isReauth || error.isSessionLost) {
            return false;
        }
    }
    // Transport / 5xx: a couple of retries.
    return failureCount < 2;
}

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: STALE_MS.DEFAULT,
            // Deliberate: refresh when the merchant returns to the tab, but the
            // 30s stale window keeps quick tab-flips from refetching.
            refetchOnWindowFocus: true,
            // Don't poll a hidden tab — saves session tokens and API calls.
            refetchIntervalInBackground: false,
            retry: retryQuery,
        },
        mutations: {
            // Mutations never auto-retry here; the only retries are the bounded
            // transport ones in api.ts, which reuse the idempotency key.
            retry: false,
        },
    },
});
