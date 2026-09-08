import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  ChoiceList,
  IndexFilters,
  IndexTable,
  InlineStack,
  Layout,
  Modal,
  Page,
  Text,
  TextField,
  useIndexResourceState,
  useSetIndexFiltersMode,
} from "@shopify/polaris";
import { useCallback, useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { useAppToast } from "../hooks/useAppToast";

type Contact = {
  id: string;
  name: string;
  phone: string;
  optIn: boolean;
  orders: number;
  spend: string;
  lastMessage: string;
  tags: string[];
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    contacts: [
      { id: "c1", name: "Ali Ahmed", phone: "+92 300 1234456", optIn: true, orders: 3, spend: "$142", lastMessage: "2 min ago", tags: ["vip"] },
      { id: "c2", name: "Sarah Khan", phone: "+92 321 9876543", optIn: true, orders: 1, spend: "$38", lastMessage: "14 min ago", tags: [] },
      { id: "c3", name: "Hassan Malik", phone: "+92 333 4567891", optIn: true, orders: 2, spend: "$88", lastMessage: "1 hr ago", tags: ["support"] },
      { id: "c4", name: "Fatima Noor", phone: "+92 305 2223344", optIn: true, orders: 5, spend: "$412", lastMessage: "3 hr ago", tags: ["vip"] },
      { id: "c5", name: "Omar Farooq", phone: "+92 311 8889990", optIn: false, orders: 1, spend: "$28", lastMessage: "5 hr ago", tags: [] },
      { id: "c6", name: "Ayesha Malik", phone: "+92 302 4441122", optIn: true, orders: 8, spend: "$964", lastMessage: "1 day ago", tags: ["vip", "wholesale"] },
      { id: "c7", name: "Bilal Raza", phone: "+92 345 6667788", optIn: false, orders: 0, spend: "$0", lastMessage: "3 days ago", tags: ["prospect"] },
    ] as Contact[],
  };
};

export default function ContactsRoute() {
  const { contacts } = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [optInFilter, setOptInFilter] = useState<string[]>([]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const { mode, setMode } = useSetIndexFiltersMode();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter((c) => {
      if (q && !c.name.toLowerCase().includes(q) && !c.phone.toLowerCase().includes(q)) return false;
      if (tagFilter.length && !tagFilter.some((t) => c.tags.includes(t))) return false;
      if (optInFilter.length) {
        const has = optInFilter.includes(c.optIn ? "yes" : "no");
        if (!has) return false;
      }
      return true;
    });
  }, [contacts, query, tagFilter, optInFilter]);

  const { selectedResources, allResourcesSelected, handleSelectionChange } =
    useIndexResourceState(filtered.map((c) => ({ id: c.id })));

  const bulkSend = useCallback(
    () => toast.success(`Broadcast queued to ${selectedResources.length} contacts.`),
    [selectedResources, toast],
  );
  const bulkTag = useCallback(
    () => toast.success(`Added tag to ${selectedResources.length} contacts.`),
    [selectedResources, toast],
  );
  const bulkExport = useCallback(
    () => toast.success(`Exporting ${selectedResources.length} contacts to CSV.`),
    [selectedResources, toast],
  );

  const detail = detailId ? contacts.find((c) => c.id === detailId) ?? null : null;

  return (
    <Page
      title="Contacts"
      subtitle={`${contacts.length} contacts · ${contacts.filter((c) => c.optIn).length} opted in for WhatsApp.`}
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: "Import contacts",
        onAction: () => setImportOpen(true),
      }}
      secondaryActions={[
        {
          content: "Export all",
          onAction: () => toast.success("Export queued. Delivered by email."),
        },
        {
          content: "Sync from Shopify",
          onAction: () => toast.success("Shopify customer sync started."),
        },
      ]}
    >
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Card padding="0">
              <IndexFilters
                queryValue={query}
                queryPlaceholder="Search by name or phone"
                onQueryChange={setQuery}
                onQueryClear={() => setQuery("")}
                onSort={() => undefined}
                mode={mode}
                setMode={setMode}
                cancelAction={{ onAction: () => undefined, disabled: false, loading: false }}
                tabs={[]}
                selected={0}
                filters={[
                  {
                    key: "tag",
                    label: "Tag",
                    filter: (
                      <ChoiceList
                        title="Tag"
                        titleHidden
                        allowMultiple
                        choices={[
                          { label: "VIP", value: "vip" },
                          { label: "Support", value: "support" },
                          { label: "Wholesale", value: "wholesale" },
                          { label: "Prospect", value: "prospect" },
                        ]}
                        selected={tagFilter}
                        onChange={setTagFilter}
                      />
                    ),
                    shortcut: true,
                  },
                  {
                    key: "optIn",
                    label: "WhatsApp opt-in",
                    filter: (
                      <ChoiceList
                        title="Opt-in"
                        titleHidden
                        allowMultiple
                        choices={[
                          { label: "Opted in", value: "yes" },
                          { label: "Not opted in", value: "no" },
                        ]}
                        selected={optInFilter}
                        onChange={setOptInFilter}
                      />
                    ),
                    shortcut: true,
                  },
                ]}
                appliedFilters={[
                  ...tagFilter.map((t) => ({
                    key: `tag-${t}`,
                    label: `Tag: ${t}`,
                    onRemove: () => setTagFilter((tf) => tf.filter((x) => x !== t)),
                  })),
                  ...optInFilter.map((o) => ({
                    key: `opt-${o}`,
                    label: `Opt-in: ${o}`,
                    onRemove: () => setOptInFilter((of) => of.filter((x) => x !== o)),
                  })),
                ]}
                onClearAll={() => {
                  setTagFilter([]);
                  setOptInFilter([]);
                }}
              />
              <IndexTable
                resourceName={{ singular: "contact", plural: "contacts" }}
                itemCount={filtered.length}
                selectedItemsCount={allResourcesSelected ? "All" : selectedResources.length}
                onSelectionChange={handleSelectionChange}
                promotedBulkActions={[
                  { content: "Send WhatsApp broadcast", onAction: bulkSend },
                  { content: "Add tag", onAction: bulkTag },
                  { content: "Export", onAction: bulkExport },
                ]}
                bulkActions={[
                  {
                    content: "Remove opt-in",
                    onAction: () =>
                      toast.success(`Opt-in removed for ${selectedResources.length}.`),
                  },
                ]}
                headings={[
                  { title: "Name" },
                  { title: "Phone" },
                  { title: "Opt-in" },
                  { title: "Orders", alignment: "end" },
                  { title: "Total spend", alignment: "end" },
                  { title: "Last message" },
                  { title: "Tags" },
                ]}
              >
                {filtered.map((c, i) => (
                  <IndexTable.Row
                    id={c.id}
                    key={c.id}
                    position={i}
                    selected={selectedResources.includes(c.id)}
                    onClick={() => setDetailId(c.id)}
                  >
                    <IndexTable.Cell>
                      <Text as="span" variant="bodyMd" fontWeight="semibold">{c.name}</Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" variant="bodyMd">{c.phone}</Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      {c.optIn ? <Badge tone="success">Opted in</Badge> : <Badge>Not opted in</Badge>}
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" variant="bodyMd" alignment="end" numeric>{c.orders}</Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" variant="bodyMd" alignment="end" numeric>{c.spend}</Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <Text as="span" tone="subdued" variant="bodyMd">{c.lastMessage}</Text>
                    </IndexTable.Cell>
                    <IndexTable.Cell>
                      <InlineStack gap="100" wrap>
                        {c.tags.length === 0 ? (
                          <Text as="span" tone="subdued" variant="bodySm">—</Text>
                        ) : (
                          c.tags.map((t) => <Badge key={t} size="small">{t}</Badge>)
                        )}
                      </InlineStack>
                    </IndexTable.Cell>
                  </IndexTable.Row>
                ))}
              </IndexTable>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>

      <Modal
        open={detail !== null}
        onClose={() => setDetailId(null)}
        title={detail?.name ?? ""}
        primaryAction={
          detail
            ? {
                content: "Open in Inbox",
                onAction: () => {
                  toast.success(`Opening ${detail.name} in the Inbox.`);
                  setDetailId(null);
                },
              }
            : undefined
        }
        secondaryActions={
          detail
            ? [
                {
                  content: "View in Shopify",
                  onAction: () => toast.success("Opening customer in Shopify admin."),
                },
              ]
            : []
        }
      >
        {detail ? (
          <Modal.Section>
            <BlockStack gap="300">
              <InlineStack gap="200">
                <Badge tone={detail.optIn ? "success" : undefined}>
                  {detail.optIn ? "Opted in" : "Not opted in"}
                </Badge>
                {detail.tags.map((t) => (
                  <Badge key={t}>{t}</Badge>
                ))}
              </InlineStack>
              <Text as="p" variant="bodyMd">
                {detail.phone} · {detail.orders} orders · {detail.spend} lifetime
              </Text>
              <Box
                background="bg-surface"
                borderColor="border"
                borderWidth="025"
                borderRadius="200"
                padding="300"
              >
                <Text as="span" tone="subdued" variant="bodySm">
                  Last inbound: {detail.lastMessage}
                </Text>
              </Box>
              <Text as="p" tone="subdued" variant="bodySm">
                Full profile — orders, WhatsApp thread, notes — wired to Shopify Customer API
                and Herald's conversation store in Phase 2.
              </Text>
            </BlockStack>
          </Modal.Section>
        ) : null}
      </Modal>

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import contacts"
        primaryAction={{
          content: "Start import",
          onAction: () => {
            setImportOpen(false);
            toast.success("Import queued. You'll get an email when it's done.");
          },
        }}
        secondaryActions={[{ content: "Cancel", onAction: () => setImportOpen(false) }]}
      >
        <Modal.Section>
          <BlockStack gap="300">
            <TextField
              label="CSV URL"
              autoComplete="off"
              placeholder="https://…/contacts.csv"
              helpText="Or drag a file onto this page after Phase 2 ships the uploader."
              value=""
              onChange={() => undefined}
            />
            <Text as="p" tone="subdued" variant="bodySm">
              Every imported contact needs explicit opt-in for WhatsApp — Herald marks them
              "not opted in" until you can prove consent under WhatsApp Commerce Policy.
            </Text>
          </BlockStack>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
