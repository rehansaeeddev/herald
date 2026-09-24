// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

import { RouteBoundary } from './RouteBoundary';

afterEach(cleanup);

let failing = true;
function Boom(): React.JSX.Element {
    if (failing) {
        throw new Error('route chunk failed to load');
    }
    return <p>recovered page</p>;
}

it('shows a Retry state when a route fails, and recovers on retry', async () => {
    // React logs caught errors; keep the test output clean.
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    failing = true;

    render(
        <RouteBoundary resetKey="k1">
            <Boom />
        </RouteBoundary>,
    );

    // After the one automatic retry fails, the manual Retry state is shown —
    // not a blank screen or the previous page.
    expect(await screen.findByText(/Something interrupted loading/i)).toBeTruthy();
    const retry = screen.getByText('Retry');
    expect(retry).toBeTruthy();

    // The underlying cause clears; Retry recovers the page.
    failing = false;
    act(() => {
        fireEvent.click(retry);
    });
    expect(await screen.findByText('recovered page')).toBeTruthy();

    spy.mockRestore();
});

it('clears the error when navigating to another route (resetKey change)', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    failing = true;

    const { rerender } = render(
        <RouteBoundary resetKey="k1">
            <Boom />
        </RouteBoundary>,
    );
    expect(await screen.findByText(/Something interrupted loading/i)).toBeTruthy();

    // Navigate away: a new resetKey + a healthy page renders it, no lingering error.
    failing = false;
    rerender(
        <RouteBoundary resetKey="k2">
            <p>next page</p>
        </RouteBoundary>,
    );
    expect(await screen.findByText('next page')).toBeTruthy();

    spy.mockRestore();
});
