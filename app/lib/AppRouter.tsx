import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Router, UNSAFE_createBrowserHistory as createBrowserHistory } from 'react-router';

/**
 * Browser router whose navigation commits URGENTLY.
 *
 * react-router's own `<BrowserRouter>` wraps every navigation's location update in
 * `React.startTransition`. React treats transition work as low priority and defers
 * it while the document isn't visible/painting — and Herald runs in an embedded
 * Shopify iframe that is frequently `document.hidden`. The effect: clicking the
 * admin sidebar changed the URL but the page "stuck" on the previous route until a
 * hard refresh (a hard refresh renders synchronously, not through a transition).
 *
 * This is the exact same binding as `<BrowserRouter>` — a browser history fed to
 * the low-level `<Router>` — except the location update is a plain (urgent)
 * `setState`, so navigation commits immediately whatever the visibility state.
 * There are no route-level Suspense data loaders here (data is react-query), so
 * dropping the transition costs nothing.
 *
 * It also re-emits `popstate` after any `pushState`/`replaceState`, so a URL change
 * made OUTSIDE react-router — App Bridge's sidebar navigates by `pushState` with no
 * popstate — is still reconciled. Our own navigations already sit at that location,
 * so the extra popstate is an idempotent no-op.
 */
(() => {
    const patched = window as typeof window & { __heraldPopstateRelay?: boolean };
    if (patched.__heraldPopstateRelay) return;
    patched.__heraldPopstateRelay = true;
    for (const name of ['pushState', 'replaceState'] as const) {
        const original = window.history[name];
        window.history[name] = function (this: History, ...args: Parameters<History['pushState']>): void {
            original.apply(this, args);
            window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
        };
    }
})();

const history = createBrowserHistory({ v5Compat: true });

/**
 * Dev-only nav-stall watchdog (compiled out of production by `__HERALD_DIAG__`).
 *
 * When a navigation changes the URL but the rendered route doesn't catch up
 * within 3s — the embedded hidden-tab stall — log ONE console warning with the
 * from/to routes, `document.visibilityState`, and whether App Bridge's session-
 * token request resolves. That turns "it stuck again" into evidence.
 */
function useNavStallDiagnostic(location: { pathname: string; search: string }): void {
    const rendered = useRef<string>(location.pathname + location.search);
    const pending = useRef<{ to: string; timer: number } | null>(null);

    // Install the URL watcher once. Our pushState/replaceState patch re-emits
    // popstate, so this fires for App Bridge navigations too.
    useEffect(() => {
        if (!__HERALD_DIAG__) {
            return;
        }
        const onNav = (): void => {
            const to = window.location.pathname + window.location.search;
            if (to === rendered.current) {
                return; // already showing it
            }
            if (pending.current) {
                window.clearTimeout(pending.current.timer);
            }
            const timer = window.setTimeout(() => {
                // `rendered` is kept current by the effect below; if it still
                // hasn't reached `to`, the route never painted.
                if (rendered.current !== to) {
                    void warnNavStall(rendered.current, to);
                }
                pending.current = null;
            }, 3000);
            pending.current = { to, timer };
        };
        window.addEventListener('popstate', onNav);
        return () => {
            window.removeEventListener('popstate', onNav);
            if (pending.current) {
                window.clearTimeout(pending.current.timer);
            }
        };
    }, []);

    // Once the render commits the new location, cancel any pending watchdog.
    useEffect(() => {
        if (!__HERALD_DIAG__) {
            return;
        }
        rendered.current = location.pathname + location.search;
        if (pending.current && pending.current.to === rendered.current) {
            window.clearTimeout(pending.current.timer);
            pending.current = null;
        }
    }, [location]);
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
    console.warn('[herald] nav stall: URL changed but the route did not paint within 3s', {
        from,
        to,
        visibility: document.visibilityState,
        sessionToken,
    });
}

/**
 * This router uses only the standard History API (fed to react-router's low-level
 * <Router>) plus App Bridge 4's automatic session-token injection on same-origin
 * fetches — no legacy App Bridge globals (`Shopify.navigation`, `App.create`, …).
 * App Bridge is loaded unversioned from Shopify's CDN, so if its navigation
 * behaviour shifts, the dev diagnostic above is how we catch it.
 */
export function AppRouter({ basename, children }: { basename?: string; children: ReactNode }) {
    const [state, setState] = useState({ action: history.action, location: history.location });

    // Urgent setState (not startTransition) — the whole point of this component.
    useLayoutEffect(() => history.listen(setState), []);

    useNavStallDiagnostic(state.location);

    return (
        <Router basename={basename} location={state.location} navigationType={state.action} navigator={history}>
            {children}
        </Router>
    );
}
