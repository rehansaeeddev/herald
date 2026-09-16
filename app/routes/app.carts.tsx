import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  EmptyState,
  IndexFilters,
  IndexTable,
  InlineGrid,
  InlineStack,
  Modal,
  Page,
  Select,
  Text,
  useSetIndexFiltersMode,
} from "@shopify/polaris";
import { useEffect, useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { useAppToast } from "../hooks/useAppToast";
import { usePagination } from "../hooks/usePagination";
import { TablePagination } from "../components/TablePagination";
import { TemplateParamFields } from "../components/TemplateParamFields";
import type { TemplateSendSpec } from "../lib/templates.data";
import {
  buildOutboundArgs,
  initParamValues,
  paramsComplete,
  type ParamValues,
} from "../lib/template-send";
import { fetchMetaTemplates } from "../lib/templates.server";
import { recordOutbound, startConversation } from "../lib/conversation.server";
import { sendTemplateMessage } from "../lib/whatsapp.server";
import {
  backfillFromShopify,
  getCartMetrics,
  getCheckout,
  getShopOrder,
  listAbandonedCheckouts,
  listCodOrders,
  listOrders,
  markCheckoutContacted,
  markCodPending,
} from "../lib/orders.server";

const EMPTY_ILLUSTRATION = "/empty-state.svg";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const [abandoned, orders, cod, metrics, templatesResult] = await Promise.all([
    listAbandonedCheckouts(shop),
    listOrders(shop),
    listCodOrders(shop),
    getCartMetrics(shop),
    // Approved templates for the recovery modal. Resilient: if Meta is
    // unreachable/not connected, the page still loads with an empty list.
    fetchMetaTemplates(shop).catch(() => ({ ok: false as const, error: "unreachable" })),
  ]);
  const templates =
    templatesResult.ok
      ? templatesResult.templates
          .filter((t) => t.status === "approved")
          // All approved templates are selectable now; the modal collects the
          // exact params each one needs (media header, coupon, URL suffix) from
          // its sendSpec, so we never mismatch and hit Meta error 132012.
          .map((t) => ({
            name: t.name,
            language: t.language,
            sampleValues: t.sampleValues ?? {},
            sendSpec: t.sendSpec,
          }))
      : [];
  // Distinguish "connection/token problem" from "genuinely no approved
  // templates" so the modal can tell the merchant what to actually fix.
  const templatesError = templatesResult.ok
    ? null
    : templatesResult.error === "not_connected"
      ? "WhatsApp isn’t connected for this store."
      : `Couldn’t load templates from Meta: ${templatesResult.error}`;
  return { abandoned, orders, cod, metrics, templates, templatesError };
};

/** Parse the send params the modal posts (variables + optional header/buttons). */
function parseSendParams(form: FormData): {
  variables: string[];
  header?: { type: "text" | "image" | "video" | "document"; value: string };
  buttons: { subType: string; index: string; parameters: unknown[] }[];
} {
  const safe = <T,>(key: string, fallback: T): T => {
    try {
      const v = JSON.parse(String(form.get(key) ?? ""));
      return v ?? fallback;
    } catch {
      return fallback;
    }
  };
  const variables = safe<string[]>("variables", []);
  const buttons = safe<{ subType: string; index: string; parameters: unknown[] }[]>("buttons", []);
  const rawHeader = String(form.get("header") ?? "");
  let header: { type: "text" | "image" | "video" | "document"; value: string } | undefined;
  if (rawHeader) {
    try {
      const h = JSON.parse(rawHeader);
      if (h?.type && h?.value) header = h;
    } catch {
      /* ignore malformed header */
    }
  }
  return {
    variables: Array.isArray(variables) ? variables : [],
    header,
    buttons: Array.isArray(buttons) ? buttons : [],
  };
}

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  const shop = session.shop;
  const intent = String(form.get("intent"));

  if (intent === "backfill") {
    const result = await backfillFromShopify(shop, admin);
    return result.error
      ? { ok: false, error: result.error }
      : { ok: true, ...result };
  }

  // Manual recovery send (stage 2): send an approved template to one checkout.
  if (intent === "send_recovery") {
    const checkoutId = String(form.get("checkoutId") ?? "");
    const template = String(form.get("template") ?? "");
    const language = String(form.get("language") ?? "en_US");
    const { variables, header, buttons } = parseSendParams(form);

    const checkout = await getCheckout(shop, checkoutId);
    if (!checkout?.waId) {
      return { ok: false, error: "This checkout has no usable phone number." };
    }
    if (!template) return { ok: false, error: "Pick a template to send." };

    // Ensure a contact + conversation exist so the send shows in the Inbox.
    const conversationId = await startConversation(shop, {
      waId: checkout.waId,
      name: checkout.customerName,
      phone: checkout.phone,
    });
    const result = await sendTemplateMessage(shop, {
      to: checkout.waId,
      template,
      language,
      variables,
      header,
      buttons,
    });
    await recordOutbound(shop, conversationId, {
      type: "template",
      templateName: template,
      waMessageId: result.ok ? result.messageId : null,
      status: result.ok ? "sent" : "failed",
    });
    if (result.ok) await markCheckoutContacted(shop, checkoutId);
    return { ok: result.ok, error: result.ok ? undefined : result.error };
  }

  // COD confirmation request: send a template to the order's customer and mark
  // the order pending — the customer's reply resolves it (webhook applyCodReply).
  if (intent === "cod_confirm") {
    const orderId = String(form.get("orderId") ?? "");
    const template = String(form.get("template") ?? "");
    const language = String(form.get("language") ?? "en_US");
    const { variables, header, buttons } = parseSendParams(form);
    const order = await getShopOrder(shop, orderId);
    if (!order?.waId) return { ok: false, error: "This order has no usable phone number." };
    if (!template) return { ok: false, error: "Pick a template to send." };

    const conversationId = await startConversation(shop, {
      waId: order.waId,
      name: order.customerName,
      phone: order.phone,
    });
    const result = await sendTemplateMessage(shop, {
      to: order.waId,
      template,
      language,
      variables,
      header,
      buttons,
    });
    await recordOutbound(shop, conversationId, {
      type: "template",
      templateName: template,
      waMessageId: result.ok ? result.messageId : null,
      status: result.ok ? "sent" : "failed",
    });
    if (result.ok) await markCodPending(shop, orderId);
    return { ok: result.ok, error: result.ok ? undefined : result.error };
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

type AbandonedRow = Awaited<ReturnType<typeof listAbandonedCheckouts>>[number];
type OrderRow = Awaited<ReturnType<typeof listOrders>>[number];
type SendTarget = { id: string; name: string; subtitle: string; kind: "recovery" | "cod" };

export default function CartsRoute() {
  const { abandoned, orders, cod, metrics, templates, templatesError } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const [tab, setTab] = useState(0);
  const [sendTarget, setSendTarget] = useState<SendTarget | null>(null);
  const { mode, setMode } = useSetIndexFiltersMode();

  const abandonedPager = usePagination(abandoned, 10, "abandoned");
  const ordersPager = usePagination(orders, 10, "orders");
  const codPager = usePagination(cod, 10, "cod");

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
      fullWidth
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
            <>
              <AbandonedTable
                rows={abandonedPager.pageItems}
                onMessage={(c) =>
                  setSendTarget({
                    id: c.id,
                    name: c.customerName,
                    subtitle: `${c.phone ?? ""} · ${c.items}`,
                    kind: "recovery",
                  })
                }
              />
              <TablePagination
                pageSize={abandonedPager.pageSize}
                onPageSize={abandonedPager.setPageSize}
                hasPrevious={abandonedPager.hasPrevious}
                hasNext={abandonedPager.hasNext}
                onPrevious={abandonedPager.onPrevious}
                onNext={abandonedPager.onNext}
                label={abandonedPager.label}
                total={abandoned.length}
              />
            </>
          ) : tab === 1 ? (
            <>
              <OrdersTable rows={ordersPager.pageItems} cod={false} />
              <TablePagination
                pageSize={ordersPager.pageSize}
                onPageSize={ordersPager.setPageSize}
                hasPrevious={ordersPager.hasPrevious}
                hasNext={ordersPager.hasNext}
                onPrevious={ordersPager.onPrevious}
                onNext={ordersPager.onNext}
                label={ordersPager.label}
                total={orders.length}
              />
            </>
          ) : (
            <>
              <OrdersTable
                rows={codPager.pageItems}
                cod
                onConfirm={(o) =>
                  setSendTarget({
                    id: o.id,
                    name: o.customerName,
                    subtitle: `${o.phone ?? ""} · ${o.orderNumber}`,
                    kind: "cod",
                  })
                }
              />
              <TablePagination
                pageSize={codPager.pageSize}
                onPageSize={codPager.setPageSize}
                hasPrevious={codPager.hasPrevious}
                hasNext={codPager.hasNext}
                onPrevious={codPager.onPrevious}
                onNext={codPager.onNext}
                label={codPager.label}
                total={cod.length}
              />
            </>
          )}
        </Card>
      </BlockStack>

      <SendTemplateModal
        target={sendTarget}
        templates={templates}
        templatesError={templatesError}
        onClose={() => setSendTarget(null)}
      />
    </Page>
  );
}

function SendTemplateModal({
  target,
  templates,
  templatesError,
  onClose,
}: {
  target: SendTarget | null;
  templates: { name: string; language: string; sampleValues: Record<string, string>; sendSpec?: TemplateSendSpec }[];
  templatesError: string | null;
  onClose: () => void;
}) {
  const toast = useAppToast();
  const fetcher = useFetcher<{ ok: boolean; error?: string }>();
  const sending = fetcher.state !== "idle";
  const [templateName, setTemplateName] = useState("");
  const [params, setParams] = useState<ParamValues>(() => initParamValues(undefined));

  const isCod = target?.kind === "cod";
  const selected = useMemo(
    () => templates.find((t) => t.name === templateName) ?? null,
    [templates, templateName],
  );

  // Reset the picker each time the modal opens for a new target.
  useEffect(() => {
    if (target) setTemplateName(templates[0]?.name ?? "");
  }, [target, templates]);

  // Seed the param inputs from the selected template's spec + sample values.
  useEffect(() => {
    if (selected) setParams(initParamValues(selected.sendSpec, selected.sampleValues));
  }, [selected]);

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.ok) {
        toast.success(isCod ? "Confirmation request sent." : "Recovery message sent.");
        onClose();
      } else {
        toast.error(fetcher.data.error ?? "Send failed.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  const send = () => {
    if (!target || !selected) return;
    const args = buildOutboundArgs(selected.sendSpec, params);
    fetcher.submit(
      {
        intent: isCod ? "cod_confirm" : "send_recovery",
        ...(isCod ? { orderId: target.id } : { checkoutId: target.id }),
        template: selected.name,
        language: selected.language,
        variables: JSON.stringify(args.variables),
        header: args.header ? JSON.stringify(args.header) : "",
        buttons: JSON.stringify(args.buttons),
      },
      { method: "POST" },
    );
  };

  const noTemplates = templates.length === 0;
  const incomplete = !selected || !paramsComplete(selected.sendSpec, params);

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      title={isCod ? "Request COD confirmation" : "Send recovery message"}
      primaryAction={{
        content: isCod ? "Send request" : "Send",
        onAction: send,
        loading: sending,
        disabled: noTemplates || incomplete || Boolean(templatesError),
      }}
      secondaryActions={[{ content: "Cancel", onAction: onClose }]}
    >
      {target ? (
        <Modal.Section>
          <BlockStack gap="400">
            <BlockStack gap="100">
              <Text as="span" variant="bodyMd" fontWeight="semibold">{target.name}</Text>
              <Text as="span" tone="subdued" variant="bodySm">{target.subtitle}</Text>
            </BlockStack>

            <Banner tone={isCod ? "info" : "warning"}>
              <p>
                {isCod
                  ? "Sends a confirmation template; the customer's yes/no reply updates the order automatically."
                  : "Only message customers who expect to hear from you on WhatsApp. This goes out as an approved template."}
              </p>
            </Banner>

            {templatesError ? (
              <Banner tone="critical" title="Couldn’t load templates">
                <p>
                  {templatesError} Check the WhatsApp connection (the dev token may
                  have expired) and reload.
                </p>
              </Banner>
            ) : noTemplates ? (
              <Banner tone="critical">
                <p>
                  No approved templates found. Create and get one approved in the
                  Templates section first.
                </p>
              </Banner>
            ) : (
              <>
                <Select
                  label="Template"
                  options={templates.map((t) => ({ label: t.name, value: t.name }))}
                  value={templateName}
                  onChange={setTemplateName}
                />
                <TemplateParamFields
                  spec={selected?.sendSpec}
                  values={params}
                  onChange={setParams}
                />
              </>
            )}
          </BlockStack>
        </Modal.Section>
      ) : null}
    </Modal>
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
  onMessage,
}: {
  rows: AbandonedRow[];
  onMessage: (row: AbandonedRow) => void;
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
            {!c.phone ? (
              <Badge>No phone number</Badge>
            ) : c.contacted ? (
              <Badge tone="success">Reminder sent</Badge>
            ) : (
              <Badge tone="attention">Not contacted</Badge>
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
            <Button
              size="slim"
              disabled={!c.phone}
              onClick={() => onMessage(c)}
            >
              {c.contacted ? "Message again" : "Message"}
            </Button>
          </IndexTable.Cell>
        </IndexTable.Row>
      ))}
    </IndexTable>
  );
}

function OrdersTable({
  rows,
  cod,
  onConfirm,
}: {
  rows: OrderRow[];
  cod: boolean;
  onConfirm?: (order: OrderRow) => void;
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
        ...(cod ? [{ title: "" }] : []),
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
          {cod ? (
            <IndexTable.Cell>
              <Button
                size="slim"
                disabled={!o.phone || o.codStatus === "confirmed"}
                onClick={() => onConfirm?.(o)}
              >
                {o.codStatus === "pending" ? "Resend" : "Request confirmation"}
              </Button>
            </IndexTable.Cell>
          ) : null}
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
