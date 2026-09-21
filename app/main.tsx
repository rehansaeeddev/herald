import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';

import { queryClient } from './lib/queryClient';
import { AppLayout } from './layout/AppLayout';
import { ErrorBoundary } from './components/ErrorBoundary';
import Dashboard from './pages/Dashboard';
import Activity from './pages/Activity';
import Connection from './pages/Connection';
import Inbox from './pages/Inbox';
import Contacts from './pages/Contacts';
import Carts from './pages/Carts';
import Automations from './pages/Automations';
import AutomationBuilder from './pages/AutomationBuilder';
import Campaigns from './pages/Campaigns';
import CampaignDetail from './pages/CampaignDetail';
import Segments from './pages/Segments';
import Analytics from './pages/Analytics';
import Templates from './pages/Templates';
import TemplateEditor from './pages/TemplateEditor';
import Settings from './pages/Settings';
import Billing from './pages/Billing';
import Wizard from './pages/Wizard';
import NotFound from './pages/NotFound';

/**
 * Herald embedded frontend. Laravel serves the shell at /app/* and injects this
 * bundle; React Router takes over under the /app basename. App Bridge + Polaris
 * web components are loaded by the shell (Shopify CDN), so pages use <s-*>/<ui-*>
 * custom elements and call the Laravel API at /api/herald/*.
 */
const router = createBrowserRouter(
    [
        {
            path: '/',
            element: <AppLayout />,
            children: [
                { index: true, element: <Dashboard /> },
                // Reached from the Dashboard's "View all" — not a sidebar nav item.
                { path: 'activity', element: <Activity /> },
                { path: 'connection', element: <Connection /> },
                { path: 'inbox', element: <Inbox /> },
                { path: 'contacts', element: <Contacts /> },
                { path: 'carts', element: <Carts /> },
                { path: 'automations', element: <Automations /> },
                { path: 'automations/:id', element: <AutomationBuilder /> },
                { path: 'campaigns', element: <Campaigns /> },
                { path: 'campaigns/:id', element: <CampaignDetail /> },
                { path: 'segments', element: <Segments /> },
                { path: 'analytics', element: <Analytics /> },
                { path: 'templates', element: <Templates /> },
                { path: 'templates/:id', element: <TemplateEditor /> },
                { path: 'settings', element: <Settings /> },
                { path: 'settings/:category', element: <Settings /> },
                { path: 'billing', element: <Billing /> },
                { path: 'wizard', element: <Wizard /> },
                { path: '*', element: <NotFound /> },
            ],
        },
    ],
    { basename: '/app' },
);

const container = document.getElementById('root');
if (container === null) {
    throw new Error('Herald: missing #root element to mount the app.');
}

createRoot(container).render(
    <StrictMode>
        <ErrorBoundary>
            <QueryClientProvider client={queryClient}>
                <RouterProvider router={router} />
            </QueryClientProvider>
        </ErrorBoundary>
    </StrictMode>,
);
