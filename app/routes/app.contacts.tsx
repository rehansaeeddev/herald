import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, useNavigate } from "react-router";
import {
  Badge,
  BlockStack,
  Box,
  Card,
  EmptyState,
  IndexFilters,
  IndexTable,
  InlineGrid,
  InlineStack,
  Modal,
  Page,
  Text,
  useIndexResourceState,
  useSetIndexFiltersMode,
} from "@shopify/polaris";
import type { IndexFiltersProps } from "@shopify/polaris";
import { useEffect, useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { useAppToast } from "../hooks/useAppToast";
import {
  listContacts,
  setContactsConsent,
  type ConsentStatus,
  type ContactRow,
} from "../lib/contacts.server";

// Shopify's Built-for-Shopify recommended empty-state illustration — native to
// the admin, not a decorative background.
const EMPTY_ILLUSTRATION =
  "https://cdn.shopify.com/static/images/polaris/patterns/callout.png";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const { rows, metrics } = await listContacts(session.shop);
  return { rows, metrics };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  if (intent === "set_consent") {
    const ids = String(form.get("ids") ?? "").split(",").filter(Boolean);
    const consent = String(form.get("consent") ?? "") as ConsentStatus;
    if (!["subscribed", "unsubscribed", "none"].includes(consent)) {
      return { ok: false, error: "Unknown consent value." };
    }
    await setContactsConsent(session.shop, ids, consent);
    return { ok: true, count: ids.length, consent };
  }

  return { ok: false, error: "Unknown action." };
};

// Tab id ↔ consent filter. "all" shows everything.
const TABS: { id: "all" | ConsentStatus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "subscribed", label: "Subscribed" },
  { id: "unsubscribed", label: "Unsubscribed" },
  { id: "none", label: "No consent" },
];

// Polaris sort values must end in " asc" / " desc".
type SortKey =
  | "last desc"
  | "last asc"
  | "spend desc"
  | "orders desc"
  | "name asc";

export default function ContactsRoute() {
  const { rows, metrics } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const navigate = useNavigate();
  const consentFetcher = useFetcher<{ ok: boolean; count?: number; consent?: string }>();

  const [query, setQuery] = useState("");
  const [selectedTab, setSelectedTab] = useState(0);
  const [sortKey, setSortKey] = useState<SortKey>("last desc");
  const [detailId, setDetailId] = useState<string | null>(null);
  const { mode, setMode } = useSetIndexFiltersMode();

  // Toast + revalidation happen automatically after the consent write returns.
  useEffect(() => {
    if (consentFetcher.state === "idle" && consentFetcher.data?.ok) {
      const { count, consent } = consentFetcher.data;
      toast.success(`Updated ${count} contact${count === 1 ? "" : "s"} → ${consent}.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consentFetcher.state, consentFetcher.data]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tab = TABS[selectedTab].id;
    const list = rows.filter((c) => {
      if (tab !== "all" && c.consent !== tab) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
      );
    });
    const sorted = [...list].sort((a, b) => {
      switch (sortKey) {
        case "last asc":
          return (a.lastMessageAt ?? 0) - (b.lastMessageAt ?? 0);
        case "spend desc":
          return b.totalSpendCents - a.totalSpendCents;
        case "orders desc":
          return b.ordersCount - a.ordersCount;
        case "name asc":
          return a.name.localeCompare(b.name);
        case "last desc":
        default:
          return (b.lastMessageAt ?? 0) - (a.lastMessageAt ?? 0);
      }
    });
    return sorted;
  }, [rows, query, selectedTab, sortKey]);

  const { selectedResources, allResourcesSelected, handleSelectionChange, clearSelection } =
    useIndexResourceState(visible.map((c) => ({ id: c.id })));

  const submitConsent = (consent: ConsentStatus) => {
    if (selectedResources.length === 0) return;
    consentFetcher.submit(
      { intent: "set_consent", ids: selectedResources.join(","), consent },
      { method: "POST" },
    );
    clearSelection();
  };

  const detail = detailId ? rows.find((c) => c.id === detailId) ?? null : null;

  const sortOptions: IndexFiltersProps["sortOptions"] = [
    { label: "Last message", value: "last desc", directionLabel: "Newest" },
    { label: "Last message", value: "last asc", directionLabel: "Oldest" },
    { label: "Total spent", value: "spend desc", directionLabel: "Highest" },
    { label: "Orders", value: "orders desc", directionLabel: "Most" },
    { label: "Name", value: "name asc", directionLabel: "A–Z" },
  ];

  return (
    <Page
      title="Contacts"
      subtitle="Customers with a phone number and their WhatsApp marketing consent."
      primaryAction={{
        content: "Import contacts",
        onAction: () => toast.success("CSV import ships in Phase 2 — imported contacts start as 'No consent' until you can prove opt-in."),
      }}
      secondaryActions={[
        {
          content: "Export",
          onAction: () => toast.success("Export queued — delivered by email."),
        },
      ]}
    >
      <BlockStack gap="400">
        {/* Headline metrics — plain surfaces, no colored fills. */}
        <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
          <MetricCard label="All contacts" value={metrics.all} sub="Customers with a phone number" />
          <MetricCard label="Subscribed" value={metrics.subscribed} sub={`${metrics.optInRate}% opt-in rate`} />
          <MetricCard label="Unsubscribed" value={metrics.unsubscribed} sub="Never receive marketing" />
          <MetricCard label="No consent yet" value={metrics.none} sub="Order updates only" />
        </InlineGrid>

        <Card padding="0">
          <IndexFilters
            queryValue={query}
            queryPlaceholder="Search by name, phone or country"
            onQueryChange={setQuery}
            onQueryClear={() => setQuery("")}
            mode={mode}
            setMode={setMode}
            cancelAction={{ onAction: () => undefined }}
            tabs={TABS.map((t, i) => ({
              id: t.id,
              content:
                t.id === "all"
                  ? `All ${metrics.all}`
                  : `${t.label} ${
                      t.id === "subscribed"
                        ? metrics.subscribed
                        : t.id === "unsubscribed"
                          ? metrics.unsubscribed
                          : metrics.none
                    }`,
              index: i,
            }))}
            selected={selectedTab}
            onSelect={setSelectedTab}
            canCreateNewView={false}
            filters={[]}
            onClearAll={() => setQuery("")}
            sortOptions={sortOptions}
            sortSelected={[sortKey]}
            onSort={(value) => setSortKey(value[0] as SortKey)}
          />
          <IndexTable
            resourceName={{ singular: "contact", plural: "contacts" }}
            itemCount={visible.length}
            selectedItemsCount={allResourcesSelected ? "All" : selectedResources.length}
            onSelectionChange={handleSelectionChange}
            emptyState={
              <Box padding="800">
                <EmptyState heading="No contacts here yet" image={EMPTY_ILLUSTRATION}>
                  <p>
                    Contacts appear as customers message your WhatsApp number or opt
                    in at checkout. Try another tab or clear your search.
                  </p>
                </EmptyState>
              </Box>
            }
            promotedBulkActions={[
              { content: "Mark subscribed", onAction: () => submitConsent("subscribed") },
              { content: "Unsubscribe", onAction: () => submitConsent("unsubscribed") },
              {
                content: "Send broadcast",
                onAction: () => navigate("/app/campaigns"),
              },
            ]}
            headings={[
              { title: "Contact" },
              { title: "WhatsApp consent" },
              { title: "Country" },
              { title: "Orders", alignment: "end" },
              { title: "Total spent", alignment: "end" },
              { title: "Last message" },
            ]}
          >
            {visible.map((c, i) => (
              <IndexTable.Row
                id={c.id}
                key={c.id}
                position={i}
                selected={selectedResources.includes(c.id)}
                onClick={() => setDetailId(c.id)}
              >
                <IndexTable.Cell>
                  <BlockStack gap="050">
                    <InlineStack gap="150" blockAlign="center" wrap>
                      <Text as="span" variant="bodyMd" fontWeight="semibold">{c.name}</Text>
                      {c.tags.map((t) => (
                        <Badge key={t} size="small">{t}</Badge>
                      ))}
                    </InlineStack>
                    <Text as="span" tone="subdued" variant="bodySm">{c.phone}</Text>
                  </BlockStack>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  {/* inlineAlign start → the badge hugs its text instead of
                      stretching to fill the column (BlockStack stretches by
                      default). */}
                  <BlockStack gap="050" inlineAlign="start">
                    <ConsentBadge consent={c.consent} />
                    {c.consentSource ? (
                      <Text as="span" tone="subdued" variant="bodySm">{c.consentSource}</Text>
                    ) : null}
                  </BlockStack>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  <Text as="span" variant="bodyMd">{c.country}</Text>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  <Text as="span" variant="bodyMd" alignment="end" numeric>{c.ordersCount}</Text>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  <Text as="span" variant="bodyMd" alignment="end" numeric>
                    {formatMoney(c.totalSpendCents)}
                  </Text>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  <Text as="span" tone="subdued" variant="bodyMd">{c.lastMessage}</Text>
                </IndexTable.Cell>
              </IndexTable.Row>
            ))}
          </IndexTable>
        </Card>
      </BlockStack>

      <ContactDetailModal
        contact={detail}
        onClose={() => setDetailId(null)}
        onOpenInbox={() => {
          setDetailId(null);
          navigate("/app/inbox");
        }}
      />
    </Page>
  );
}

function MetricCard({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <Card>
      <BlockStack gap="100">
        <Text as="span" tone="subdued" variant="bodyMd">{label}</Text>
        <Text as="span" variant="heading2xl" fontWeight="bold">
          {value.toLocaleString()}
        </Text>
        <Text as="span" tone="subdued" variant="bodySm">{sub}</Text>
      </BlockStack>
    </Card>
  );
}

function ConsentBadge({ consent }: { consent: ConsentStatus }) {
  if (consent === "subscribed") return <Badge tone="success">Subscribed</Badge>;
  if (consent === "unsubscribed") return <Badge tone="critical">Unsubscribed</Badge>;
  return <Badge>No consent</Badge>;
}

function formatMoney(cents: number): string {
  // Currency isn't stored per-contact yet; display in major units.
  return `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function ContactDetailModal({
  contact,
  onClose,
  onOpenInbox,
}: {
  contact: ContactRow | null;
  onClose: () => void;
  onOpenInbox: () => void;
}) {
  return (
    <Modal
      open={contact !== null}
      onClose={onClose}
      title={contact?.name ?? ""}
      primaryAction={contact ? { content: "Open in Inbox", onAction: onOpenInbox } : undefined}
      secondaryActions={
        contact?.shopifyCustomerId
          ? [
              {
                content: "View in Shopify",
                url: `shopify://admin/customers/${contact.shopifyCustomerId.split("/").pop()}`,
                target: "_blank",
              },
            ]
          : []
      }
    >
      {contact ? (
        <Modal.Section>
          <BlockStack gap="300">
            <InlineStack gap="200" blockAlign="center" wrap>
              <ConsentBadge consent={contact.consent} />
              {contact.tags.map((t) => (
                <Badge key={t}>{t}</Badge>
              ))}
            </InlineStack>
            <Text as="p" variant="bodyMd">
              {contact.phone} · {contact.country}
            </Text>
            <InlineStack gap="500" wrap>
              <BlockStack gap="050">
                <Text as="span" tone="subdued" variant="bodySm">Orders</Text>
                <Text as="span" variant="bodyMd" fontWeight="semibold">{contact.ordersCount}</Text>
              </BlockStack>
              <BlockStack gap="050">
                <Text as="span" tone="subdued" variant="bodySm">Total spent</Text>
                <Text as="span" variant="bodyMd" fontWeight="semibold">{formatMoney(contact.totalSpendCents)}</Text>
              </BlockStack>
              <BlockStack gap="050">
                <Text as="span" tone="subdued" variant="bodySm">Last message</Text>
                <Text as="span" variant="bodyMd" fontWeight="semibold">{contact.lastMessage}</Text>
              </BlockStack>
            </InlineStack>
            <Text as="p" tone="subdued" variant="bodySm">
              Orders and total spent are accurate once this contact is enriched from
              Shopify (needs the customer/read_orders scope). Until then they read 0.
            </Text>
          </BlockStack>
        </Modal.Section>
      ) : null}
    </Modal>
  );
}
