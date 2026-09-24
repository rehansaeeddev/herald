// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, Route, Routes } from 'react-router';

import { AppRouter } from './AppRouter';

/**
 * Navigation ownership tests.
 *
 * The real failure mode ("Cause A"): Shopify / App Bridge changes the iframe URL
 * from OUTSIDE react-router (a bare history.pushState, no popstate a BrowserRouter
 * can hear). If that change doesn't reach the router, the URL moves and the view
 * doesn't. These drive that exact path and assert the rendered route follows.
 *
 * Note on the hidden-tab stall: React defers startTransition-wrapped renders while
 * document is hidden — but that deferral is the real scheduler's behaviour and is
 * NOT modelled by jsdom, so the literal "render never commits while hidden" can't
 * be reproduced in a unit test. What IS testable, and what we rely on, is the
 * reconciler firing on `visibilitychange`: a URL that changed while hidden is
 * reconciled when the tab comes back. That's the case below.
 */

function Tree() {
    return (
        <AppRouter basename="/app">
            <Routes>
                <Route path="/inbox" element={<p>page:inbox</p>} />
                <Route path="/automations" element={<p>page:automations</p>} />
                <Route path="/campaigns/:id" element={<p>page:campaign</p>} />
            </Routes>
        </AppRouter>
    );
}

/** App Bridge-style: change the iframe URL without going through react-router. */
function externalNavigate(path: string): void {
    act(() => {
        window.history.pushState(null, '', path);
    });
}

function setHidden(hidden: boolean): void {
    Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => (hidden ? 'hidden' : 'visible'),
    });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
    });
}

beforeEach(() => {
    window.history.replaceState(null, '', '/app/inbox');
});

afterEach(() => {
    cleanup();
    setHidden(false);
});

describe('AppRouter navigation ownership', () => {
    it('follows an external URL change (App Bridge pushState)', async () => {
        render(<Tree />);
        externalNavigate('/app/inbox');
        expect(await screen.findByText('page:inbox')).toBeTruthy();

        externalNavigate('/app/automations');
        expect(await screen.findByText('page:automations')).toBeTruthy();
    });

    it('follows an external nav while the document reports hidden (no visibilitychange fires)', async () => {
        setHidden(true); // stays hidden — as a prerendered/backgrounded iframe does
        render(<Tree />);
        externalNavigate('/app/inbox');
        expect(await screen.findByText('page:inbox')).toBeTruthy();

        externalNavigate('/app/automations');
        expect(await screen.findByText('page:automations')).toBeTruthy();
    });

    it('reconciles a URL change that arrived while the tab was hidden, on visibilitychange', async () => {
        render(<Tree />);
        externalNavigate('/app/inbox');
        expect(await screen.findByText('page:inbox')).toBeTruthy();

        setHidden(true);
        // URL moves while hidden.
        act(() => {
            window.history.pushState(null, '', '/app/automations');
        });
        // Coming back to the tab must land on the right page.
        setHidden(false);
        await waitFor(() => expect(screen.getByText('page:automations')).toBeTruthy());
    });

    it('handles a deep-link sub-route and browser back/forward', async () => {
        render(<Tree />);
        externalNavigate('/app/campaigns/42');
        expect(await screen.findByText('page:campaign')).toBeTruthy();

        externalNavigate('/app/inbox');
        expect(await screen.findByText('page:inbox')).toBeTruthy();

        act(() => {
            window.history.back();
        });
        expect(await screen.findByText('page:campaign')).toBeTruthy();

        act(() => {
            window.history.forward();
        });
        expect(await screen.findByText('page:inbox')).toBeTruthy();
    });

    // Characterization of the gap the reconciler closes: a bare BrowserRouter, with
    // no reconciler, does NOT follow an external pushState (Cause A). This is why
    // <AppRouter> exists. (Our minimal notifier fires a plain event a bare router
    // ignores — it never feeds react-router a fake popstate.)
    it('BASELINE: a bare BrowserRouter ignores an external pushState (Cause A)', async () => {
        window.history.replaceState(null, '', '/app/inbox');
        render(
            <BrowserRouter basename="/app">
                <Routes>
                    <Route path="/inbox" element={<p>page:inbox</p>} />
                    <Route path="/automations" element={<p>page:automations</p>} />
                </Routes>
            </BrowserRouter>,
        );
        expect(await screen.findByText('page:inbox')).toBeTruthy();

        act(() => {
            window.history.pushState(null, '', '/app/automations');
        });

        // The bug: the view stays on inbox because a bare router never hears it.
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(screen.queryByText('page:automations')).toBeNull();
        expect(screen.getByText('page:inbox')).toBeTruthy();
    });
});
