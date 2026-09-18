/**
 * Session/connection state the shell surfaces, fed by the API transport.
 *
 * Two distinct problems, deliberately kept separate:
 *  - reauthNeeded — the WhatsApp/offline connection needs re-authorising
 *    (ApiError.isReauth, code `reauth_required`, a 409). A persistent reconnect
 *    banner. NOT cleared by an unrelated success: a plain read can succeed on the
 *    session token while the offline token is still bad. Cleared by the reconnect
 *    flow via clearReauth().
 *  - sessionLost — the session token itself is gone (two 401s). The shell reloads
 *    once so App Bridge can re-establish it, guarded so a genuinely broken session
 *    can't reload-loop. The guard is cleared on the first successful response, so
 *    a later session loss reloads again instead of silently hanging.
 */
import { useSyncExternalStore } from 'react';
import type { ApiError } from './api';

interface SessionState {
    reauthNeeded: boolean;
    sessionLost: boolean;
}

let state: SessionState = { reauthNeeded: false, sessionLost: false };
const listeners = new Set<() => void>();

function setState(next: Partial<SessionState>): void {
    const merged = { ...state, ...next };
    if (merged.reauthNeeded === state.reauthNeeded && merged.sessionLost === state.sessionLost) {
        return;
    }
    state = merged;
    listeners.forEach((listener) => listener());
}

const RELOAD_GUARD_KEY = 'herald:session-reload-attempted';

function sessionStore(): Storage | null {
    try {
        return window.sessionStorage;
    } catch {
        return null; // private mode / storage disabled
    }
}

export function reloadAlreadyAttempted(): boolean {
    return sessionStore()?.getItem(RELOAD_GUARD_KEY) === '1';
}

export function markReloadAttempted(): void {
    sessionStore()?.setItem(RELOAD_GUARD_KEY, '1');
}

/** Route a failed request to the right piece of session state. */
export function reportApiError(error: ApiError): void {
    if (error.isReauth) {
        setState({ reauthNeeded: true });
    } else if (error.isSessionLost) {
        setState({ sessionLost: true });
    }
}

/**
 * On any successful response the session token clearly works, so drop the reload
 * guard (a later loss can reload again) and clear a stale sessionLost flag. Reauth
 * is left alone — it's about the connection, not the session token.
 */
export function notifyApiSuccess(): void {
    sessionStore()?.removeItem(RELOAD_GUARD_KEY);
    if (state.sessionLost) {
        setState({ sessionLost: false });
    }
}

/** Called by the reconnect flow once the merchant has re-authorised. */
export function clearReauth(): void {
    setState({ reauthNeeded: false });
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function getSnapshot(): SessionState {
    return state;
}

export function useSessionState(): SessionState {
    return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
