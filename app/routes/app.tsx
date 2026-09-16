import type { HeadersFunction, LoaderFunctionArgs } from "react-router";
import { Link, Outlet, useLoaderData, useRouteError } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { AppProvider } from "@shopify/shopify-app-react-router/react";
import { NavMenu } from "@shopify/app-bridge-react";
import { AppProvider as PolarisAppProvider } from "@shopify/polaris";
import enTranslations from "@shopify/polaris/locales/en.json";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";

import { authenticate } from "../shopify.server";
import { PolarisLink } from "../components/PolarisLink";

export const links = () => [{ rel: "stylesheet", href: polarisStyles }];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return { apiKey: process.env.SHOPIFY_API_KEY || "" };
};

/**
 * Root layout for every embedded /app/* page. NavMenu order matches the
 * mockup sidebar: primary journey (Inbox → Automations → Chatbot → Analytics)
 * with supporting pages (Templates, Campaigns, Contacts, Segments, Team,
 * Billing, Integrations, Settings) grouped after. The Setup Wizard is only
 * linked from the Dashboard banner, so it stays out of the persistent nav.
 */
export default function App() {
  const { apiKey } = useLoaderData<typeof loader>();
  return (
    // Shopify AppProvider = App Bridge + Polaris web-components script.
    // Polaris React components need their own AppProvider for i18n context
    // (the react-router package no longer provides it), and linkComponent
    // routes Polaris `url` links through react-router for SPA navigation.
    <AppProvider apiKey={apiKey}>
      <PolarisAppProvider i18n={enTranslations} linkComponent={PolarisLink}>
        <NavMenu>
        {/* Phase 1 — basic WhatsApp Business API: connect a number, send/receive,
            manage templates. The feature pages below are parked (routes still
            exist) until the core API flow + Meta connection are done. */}
        <Link to="/app" rel="home">Dashboard</Link>
        <Link to="/app/connection">Connection</Link>
        <Link to="/app/inbox">Inbox</Link>
        <Link to="/app/contacts">Contacts</Link>
        <Link to="/app/carts">Carts &amp; orders</Link>
        <Link to="/app/templates">Templates</Link>
        <Link to="/app/settings">Settings</Link>
        {/* Parked — re-enable after the basic WBA API + Meta work:
        <Link to="/app/automations">Automations</Link>
        <Link to="/app/chatbot">AI Chatbot</Link>
        <Link to="/app/campaigns">Campaigns</Link>
        <Link to="/app/segments">Segments</Link>
        <Link to="/app/analytics">Analytics</Link>
        <Link to="/app/team">Team</Link>
        <Link to="/app/integrations">Integrations</Link>
        <Link to="/app/billing">Billing</Link>
        */}
        </NavMenu>
        <Outlet />
      </PolarisAppProvider>
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
