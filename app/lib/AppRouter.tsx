import { useEffect, useRef, type ReactNode } from 'react';
import { BrowserRouter, useLocation, useNavigate } from 'react-router';

/**
 * Minimal location notifier — the ONE App Bridge behaviour we still work around.
 *
 * App Bridge changes the iframe URL with `history.pushState`/`replaceState`, which
 * fires NO `popstate` that `<BrowserRouter>` can hear. This dispatches a plain
 * `herald:locationchange` event (only <UrlReconciler> below listens) so the router
 * can follow an outside URL change.
 *
 * This is NOT the old patch. The old one re-emitted a synthetic `popstate` carrying
 * App Bridge's foreign `history.state` (no react-router `idx`), which react-router
 * mis-handled — the URL moved and the view didn't (the diagnosed "Cause A"). That
 * patch is gone; this notifier never feeds react-router a fake popstate.
 */
(() => {
    const patched = window as typeof window & { __heraldLocationNotifier?: boolean };
    if (patched.__heraldLocationNotifier) {
        return;
    }
    patched.__heraldLocationNotifier = true;
    for (const name of ['pushState', 'replaceState'] as const) {
        const original = window.history[name];
        window.history[name] = function (this: History, ...args: Parameters<History['pushState']>): void {
            original.apply(this, args);
            window.dispatchEvent(new Event('herald:locationchange'));
        };
    }
})();

/**
 * Self-healing URL reconciler (Fix 2). The router is the single owner of the view;
 * this catches the cases where the URL is changed from OUTSIDE it — App Bridge's
 * `pushState` (via the notifier above) and the tab coming back into focus. If the
 * router's location has drifted from `window.location`, it navigates to catch up.
 *
 * `popstate` is deliberately NOT handled here — `<BrowserRouter>` already owns
 * back/forward; double-handling it would fight the browser's own history move.
 *
 * The check is deferred to a microtask so the router's OWN navigations (which also
 * fire the notifier) settle first and read as no-ops — only a genuine outside
 * change remains a drift. A dev-only log fires when it actually corrects one; if
 * that keeps firing after the BrowserRouter switch, the URL is still being changed
 * out from under the router and the root cause isn't gone.
 */
function UrlReconciler({ basename }: { basename?: string }): null {
    const location = useLocation();
    const navigate = useNavigate();

    // Latest router location (basename-relative), read synchronously by reconcile.
    const currentRef = useRef('');
    currentRef.current = location.pathname + location.search;
    // The target we're already navigating to — guards against a re-entrant loop
    // (our own navigate → replaceState → notifier → reconcile).
    const navigatingToRef = useRef<string | null>(null);
    // Pending stall watchdog for the current correction.
    const stallTimer = useRef<number | null>(null);

    useEffect(() => {
        navigatingToRef.current = null;
        if (stallTimer.current !== null) {
            window.clearTimeout(stallTimer.current);
            stallTimer.current = null;
        }
    }, [location]);

    useEffect(() => {
        const base = (basename ?? '').replace(/\/+$/, '');
        const relative = (pathname: string): string => {
            if (base && (pathname === base || pathname.startsWith(`${base}/`))) {
                return pathname.slice(base.length) || '/';
            }
            return pathname || '/';
        };

        const reconcile = (): void => {
            const target = relative(window.location.pathname) + window.location.search;
            if (target === currentRef.current || target === navigatingToRef.current) {
                return; // router already there, or already heading there
            }
            navigatingToRef.current = target;

            if (__HERALD_DIAG__) {
                // eslint-disable-next-line no-console
                console.warn('[herald] URL reconciler corrected drift', {
                    from: currentRef.current,
                    to: target,
                    visibility: document.visibilityState,
                });
                // If the correction still hasn't painted in 3s, the render — not the
                // URL — is stuck; capture that separately (with session-token state).
                if (stallTimer.current !== null) {
                    window.clearTimeout(stallTimer.current);
                }
                stallTimer.current = window.setTimeout(() => {
                    if (currentRef.current !== target) {
                        void warnNavStall(currentRef.current, target);
                    }
                }, 3000);
            }

            navigate(target, { replace: true });
        };

        const schedule = (): void => queueMicrotask(reconcile);
        window.addEventListener('herald:locationchange', schedule);
        document.addEventListener('visibilitychange', schedule);
        return () => {
            window.removeEventListener('herald:locationchange', schedule);
            document.removeEventListener('visibilitychange', schedule);
        };
    }, [navigate, basename]);

    return null;
}

async function warnNavStall(from: string, to: string): Promise<void> {
    let sessionToken = 'no-idToken-api';
    try {
        const idToken = window.shopify?.idToken;
        if (typeof idToken === 'function') {
            sessionToken = await Promise.race([
                idToken().then(
                    () => 'resolved',
                    () => 'rejected',
                ),
                new Promise<string>((resolve) => window.setTimeout(() => resolve('timeout>1s'), 1000)),
            ]);
        }
    } catch {
        sessionToken = 'error';
    }
    // eslint-disable-next-line no-console
    console.warn('[herald] nav stall: URL reconciled but the route did not paint within 3s', {
        from,
        to,
        visibility: document.visibilityState,
        sessionToken,
    });
}

/**
 * The app's router. A standard `<BrowserRouter>` (the router is the single owner of
 * the URL inside the iframe) plus a self-healing reconciler for outside URL changes.
 * Navigation uses only the History API + App Bridge 4's automatic session-token
 * injection on same-origin fetches — no legacy App Bridge globals.
 */
export function AppRouter({ basename, children }: { basename?: string; children: ReactNode }) {
    return (
        <BrowserRouter basename={basename}>
            <UrlReconciler basename={basename} />
            {children}
        </BrowserRouter>
    );
}
