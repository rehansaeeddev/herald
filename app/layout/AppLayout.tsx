import { type MouseEvent } from 'react';
import { Outlet, useNavigate } from 'react-router';

import { SessionNotices } from '../components/SessionNotices';

/**
 * The persistent app frame. Renders the Shopify admin sidebar via App Bridge's
 * <ui-nav-menu> web component, then the active page in <Outlet>. Order matches
 * the original app; the Setup Wizard is intentionally absent — it's reached from
 * the Dashboard, not the nav.
 */
const NAV_ITEMS: { to: string; label: string; home?: boolean }[] = [
    { to: '/app', label: 'Dashboard', home: true },
    { to: '/app/connection', label: 'Connection' },
    { to: '/app/inbox', label: 'Inbox' },
    { to: '/app/contacts', label: 'Contacts' },
    { to: '/app/carts', label: 'Carts & orders' },
    { to: '/app/automations', label: 'Automations' },
    { to: '/app/campaigns', label: 'Campaigns' },
    { to: '/app/segments', label: 'Segments' },
    { to: '/app/templates', label: 'Templates' },
    { to: '/app/settings', label: 'Settings' },
];

export function AppLayout() {
    const navigate = useNavigate();

    /**
     * <ui-nav-menu> renders plain <a> tags; a normal click reloads the whole SPA.
     * Intercept a plain left-click and hand it to React Router, but leave the href
     * alone so middle-click / ctrl+click / right-click still open it the browser's
     * way.
     */
    function handleNavClick(event: MouseEvent<HTMLAnchorElement>): void {
        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }

        const href = event.currentTarget.getAttribute('href') ?? '';
        if (!href.startsWith('/app')) {
            return;
        }

        event.preventDefault();
        navigate(href.slice('/app'.length) || '/');
    }

    return (
        <>
            {/* App Bridge requires the first item to be the app's home link (rel="home"). */}
            <ui-nav-menu>
                {NAV_ITEMS.map((item) => (
                    <a
                        key={item.to}
                        href={item.to}
                        rel={item.home ? 'home' : undefined}
                        onClick={handleNavClick}
                    >
                        {item.label}
                    </a>
                ))}
            </ui-nav-menu>

            <SessionNotices />
            <Outlet />
        </>
    );
}
