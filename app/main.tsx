import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Route, Routes } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';

import { AppRouter } from './lib/AppRouter';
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
const container = document.getElementById('root');
if (container === null) {
    throw new Error('Herald: missing #root element to mount the app.');
}

createRoot(container).render(
    <StrictMode>
        <ErrorBoundary>
            <QueryClientProvider client={queryClient}>
                <AppRouter basename="/app">
                    <Routes>
                        <Route element={<AppLayout />}>
                            <Route index element={<Dashboard />} />
                            {/* Reached from the Dashboard's "View all" — not a sidebar nav item. */}
                            <Route path="activity" element={<Activity />} />
                            <Route path="connection" element={<Connection />} />
                            <Route path="inbox" element={<Inbox />} />
                            <Route path="contacts" element={<Contacts />} />
                            <Route path="carts" element={<Carts />} />
                            <Route path="automations" element={<Automations />} />
                            <Route path="automations/:id" element={<AutomationBuilder />} />
                            <Route path="campaigns" element={<Campaigns />} />
                            <Route path="campaigns/:id" element={<CampaignDetail />} />
                            <Route path="segments" element={<Segments />} />
                            <Route path="analytics" element={<Analytics />} />
                            <Route path="templates" element={<Templates />} />
                            <Route path="templates/:id" element={<TemplateEditor />} />
                            <Route path="settings" element={<Settings />} />
                            <Route path="settings/:category" element={<Settings />} />
                            <Route path="billing" element={<Billing />} />
                            <Route path="wizard" element={<Wizard />} />
                            <Route path="*" element={<NotFound />} />
                        </Route>
                    </Routes>
                </AppRouter>
            </QueryClientProvider>
        </ErrorBoundary>
    </StrictMode>,
);
