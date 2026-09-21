import { useLayoutEffect, useState, type ReactNode } from 'react';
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

export function AppRouter({ basename, children }: { basename?: string; children: ReactNode }) {
    const [state, setState] = useState({ action: history.action, location: history.location });

    // Urgent setState (not startTransition) — the whole point of this component.
    useLayoutEffect(() => history.listen(setState), []);

    return (
        <Router basename={basename} location={state.location} navigationType={state.action} navigator={history}>
            {children}
        </Router>
    );
}
