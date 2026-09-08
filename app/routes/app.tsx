import type { HeadersFunction, LoaderFunctionArgs } from "@remix-run/node";
import { Link, Outlet, useLoaderData, useRouteError } from "@remix-run/react";
import { boundary } from "@shopify/shopify-app-remix/server";
import { AppProvider } from "@shopify/shopify-app-remix/react";
import { NavMenu } from "@shopify/app-bridge-react";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";

import { authenticate } from "../shopify.server";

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
    <AppProvider isEmbeddedApp apiKey={apiKey}>
      <NavMenu>
        <Link to="/app" rel="home">Dashboard</Link>
        <Link to="/app/connection">Connection</Link>
        <Link to="/app/inbox">Inbox</Link>
        <Link to="/app/automations">Automations</Link>
        <Link to="/app/chatbot">AI Chatbot</Link>
        <Link to="/app/templates">Templates</Link>
        <Link to="/app/campaigns">Campaigns</Link>
        <Link to="/app/contacts">Contacts</Link>
        <Link to="/app/segments">Segments</Link>
        <Link to="/app/analytics">Analytics</Link>
        <Link to="/app/team">Team</Link>
        <Link to="/app/integrations">Integrations</Link>
        <Link to="/app/billing">Billing</Link>
        <Link to="/app/settings">Settings</Link>
      </NavMenu>
      <Outlet />
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
