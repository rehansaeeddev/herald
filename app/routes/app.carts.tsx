import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  EmptyState,
  IndexFilters,
  IndexTable,
  InlineGrid,
  InlineStack,
  Page,
  Text,
  Tooltip,
  useSetIndexFiltersMode,
} from "@shopify/polaris";
import { useEffect, useState } from "react";

import { authenticate } from "../shopify.server";
import { useAppToast } from "../hooks/useAppToast";
import {
  backfillFromShopify,
  getCartMetrics,
  listAbandonedCheckouts,
  listCodOrders,
  listOrders,
} from "../lib/orders.server";

const EMPTY_ILLUSTRATION = "/empty-state.svg";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const [abandoned, orders, cod, metrics] = await Promise.all([
    listAbandonedCheckouts(shop),
    listOrders(shop),
    listCodOrders(shop),
    getCartMetrics(shop),
  ]);
  return { abandoned, orders, cod, metrics };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  if (String(form.get("intent")) === "backfill") {
    const result = await backfillFromShopify(session.shop, admin);
    return result.error
      ? { ok: false, error: result.error }
      : { ok: true, ...result };
  }
  return { ok: false, error: "Unknown action." };
};

function formatMoney(cents: number, currency: string | null): string {
  const amount = cents / 100;
  if (currency) {
    try {
      return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount);
    } catch {
      // Unknown currency code — fall through to a plain format.
    }
  }
  return `$${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function CartsRoute() {
  const { abandoned, orders, cod, metrics } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const [tab, setTab] = useState(0);
  const { mode, setMode } = useSetIndexFiltersMode();

  const backfill = useFetcher<{ ok: boolean; orders?: number; checkouts?: number; error?: string }>();
  const syncing = backfill.state !== "idle";
  useEffect(() => {
    if (backfill.state === "idle" && backfill.data) {
      if (backfill.data.ok) {
        toast.success(
          `Synced ${backfill.data.orders ?? 0} orders and ${backfill.data.checkouts ?? 0} checkouts.`,
        );
      } else {
        toast.error(backfill.data.error ?? "Sync failed.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backfill.state, backfill.data]);

  const tabs = [
    { id: "abandoned", content: `Abandoned checkouts ${abandoned.length}` },
    { id: "orders", content: `Orders ${orders.length}` },
    { id: "cod", content: `Cash on delivery ${cod.length}` },
  ].map((t, i) => ({ ...t, index: i }));

  return (
    <Page
      title="Carts & orders"
      subtitle="Recover abandoned checkouts and confirm orders over WhatsApp."
      primaryAction={{
        content: "Sync from Shopify",
        loading: syncing,
        onAction: () => backfill.submit({ intent: "backfill" }, { method: "POST" }),
      }}
      secondaryActions={[{ content: "Automations", url: "/app/automations" }]}
    >
      <BlockStack gap="400">
        <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
          <MetricCard
            label="Recovered revenue"
            value={formatMoney(metrics.recoveredRevenueCents, metrics.currency)}
            sub={`${metrics.recoveredCount} of ${metrics.cartsInWindow} carts, last 3 days`}
          />
          <MetricCard
            label="Recovery rate"
            value={`${metrics.recoveryRate}%`}
            sub="Of carts with a phone number"
          />
          <MetricCard
            label="COD confirmation rate"
            value={`${metrics.codConfirmationRate}%`}
            sub={`${metrics.codWaiting} waiting for a reply`}
          />
          <MetricCard
            label="Missing phone number"
            value={String(metrics.missingPhone)}
            sub="Make phone required at checkout"
          />
        </InlineGrid>

        <Card padding="0">
          <IndexFilters
            queryValue=""
            queryPlaceholder="Search"
            onQueryChange={() => undefined}
            onQueryClear={() => undefined}
            hideQueryField
            mode={mode}
            setMode={setMode}
            cancelAction={{ onAction: () => undefined }}
            tabs={tabs}
            selected={tab}
            onSelect={setTab}
            canCreateNewView={false}
            filters={[]}
            onClearAll={() => undefined}
          />

          {tab === 0 ? (
            <AbandonedTable rows={abandoned} />
          ) : tab === 1 ? (
            <OrdersTable rows={orders} cod={false} />
          ) : (
            <OrdersTable rows={cod} cod />
          )}
        </Card>
      </BlockStack>
    </Page>
  );
}

function MetricCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card>
      <BlockStack gap="100">
        <Text as="span" tone="subdued" variant="bodyMd">{label}</Text>
        <Text as="span" variant="heading2xl" fontWeight="bold">{value}</Text>
        <Text as="span" tone="subdued" variant="bodySm">{sub}</Text>
      </BlockStack>
    </Card>
  );
}

function AbandonedTable({
  rows,
}: {
  rows: Awaited<ReturnType<typeof listAbandonedCheckouts>>;
}) {
  if (rows.length === 0) {
    return (
      <Box padding="800">
        <EmptyState heading="No abandoned checkouts" image={EMPTY_ILLUSTRATION}>
          <p>
            When a shopper starts checkout and doesn’t finish, it shows here so you
            can win the sale back over WhatsApp.
          </p>
        </EmptyState>
      </Box>
    );
  }
  return (
    <IndexTable
      resourceName={{ singular: "checkout", plural: "checkouts" }}
      itemCount={rows.length}
      selectable={false}
      headings={[
        { title: "Customer" },
        { title: "WhatsApp" },
        { title: "Cart" },
        { title: "Value", alignment: "end" },
        { title: "Abandoned" },
        { title: "" },
      ]}
    >
      {rows.map((c, i) => (
        <IndexTable.Row id={c.id} key={c.id} position={i}>
          <IndexTable.Cell>
            <BlockStack gap="050">
              <Text as="span" variant="bodyMd" fontWeight="semibold">{c.customerName}</Text>
              <Text as="span" tone="subdued" variant="bodySm">
                {c.phone ?? "No phone number"}
              </Text>
            </BlockStack>
          </IndexTable.Cell>
          <IndexTable.Cell>
            {c.phone ? (
              <Badge tone="attention">Not contacted</Badge>
            ) : (
              <Badge>No phone number</Badge>
            )}
          </IndexTable.Cell>
          <IndexTable.Cell>
            <Text as="span" variant="bodyMd">{c.items}</Text>
          </IndexTable.Cell>
          <IndexTable.Cell>
            <Text as="span" variant="bodyMd" alignment="end" numeric>
              {formatMoney(c.totalCents, c.currency)}
            </Text>
          </IndexTable.Cell>
          <IndexTable.Cell>
            <Text as="span" tone="subdued" variant="bodyMd">{c.abandoned}</Text>
          </IndexTable.Cell>
          <IndexTable.Cell>
            {/* Sending is stage 2 — the button is here but disabled for now. */}
            <Tooltip content="Sending recovery messages comes next (stage 2)">
              <Button size="slim" disabled>Message</Button>
            </Tooltip>
          </IndexTable.Cell>
        </IndexTable.Row>
      ))}
    </IndexTable>
  );
}

function OrdersTable({
  rows,
  cod,
}: {
  rows: Awaited<ReturnType<typeof listOrders>>;
  cod: boolean;
}) {
  if (rows.length === 0) {
    return (
      <Box padding="800">
        <EmptyState
          heading={cod ? "No cash-on-delivery orders" : "No orders yet"}
          image={EMPTY_ILLUSTRATION}
        >
          <p>
            {cod
              ? "COD orders appear here so you can confirm them over WhatsApp before shipping."
              : "Orders sync here from Shopify so you can send updates over WhatsApp."}
          </p>
        </EmptyState>
      </Box>
    );
  }
  return (
    <IndexTable
      resourceName={{ singular: "order", plural: "orders" }}
      itemCount={rows.length}
      selectable={false}
      headings={[
        { title: "Customer" },
        { title: "Order" },
        { title: cod ? "COD status" : "Payment" },
        { title: "Fulfillment" },
        { title: "Value", alignment: "end" },
        { title: "Processed" },
      ]}
    >
      {rows.map((o, i) => (
        <IndexTable.Row id={o.id} key={o.id} position={i}>
          <IndexTable.Cell>
            <BlockStack gap="050">
              <Text as="span" variant="bodyMd" fontWeight="semibold">{o.customerName}</Text>
              <Text as="span" tone="subdued" variant="bodySm">{o.phone ?? "—"}</Text>
            </BlockStack>
          </IndexTable.Cell>
          <IndexTable.Cell>
            <Text as="span" variant="bodyMd">{o.orderNumber}</Text>
          </IndexTable.Cell>
          <IndexTable.Cell>
            {cod ? (
              <CodBadge status={o.codStatus} />
            ) : (
              <Text as="span" variant="bodyMd">{o.financialStatus ?? "—"}</Text>
            )}
          </IndexTable.Cell>
          <IndexTable.Cell>
            <Text as="span" variant="bodyMd">{o.fulfillmentStatus ?? "Unfulfilled"}</Text>
          </IndexTable.Cell>
          <IndexTable.Cell>
            <Text as="span" variant="bodyMd" alignment="end" numeric>
              {formatMoney(o.totalCents, o.currency)}
            </Text>
          </IndexTable.Cell>
          <IndexTable.Cell>
            <Text as="span" tone="subdued" variant="bodyMd">{o.processed}</Text>
          </IndexTable.Cell>
        </IndexTable.Row>
      ))}
    </IndexTable>
  );
}

function CodBadge({ status }: { status: string }) {
  if (status === "confirmed") return <Badge tone="success">Confirmed</Badge>;
  if (status === "declined") return <Badge tone="critical">Declined</Badge>;
  if (status === "pending") return <Badge tone="attention">Waiting for reply</Badge>;
  return <Badge>Not contacted</Badge>;
}
