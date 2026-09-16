import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import {
  Badge,
  BlockStack,
  Box,
  Card,
  EmptyState,
  IndexFilters,
  IndexTable,
  InlineGrid,
  Modal,
  Page,
  Text,
  TextField,
  useSetIndexFiltersMode,
} from "@shopify/polaris";
import { useEffect, useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { useAppToast } from "../hooks/useAppToast";
import {
  createCampaign,
  listCampaigns,
  type CampaignRow,
} from "../lib/campaigns.server";

const EMPTY_ILLUSTRATION = "/empty-state.svg";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const { rows, metrics } = await listCampaigns(session.shop);
  return { rows, metrics };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  if (String(form.get("intent")) === "create") {
    const name = String(form.get("name") ?? "").trim();
    if (!name) return { ok: false, error: "Give the campaign a name." };
    await createCampaign(session.shop, { name });
    return { ok: true, created: true };
  }
  return { ok: false, error: "Unknown action." };
};

const TABS: { id: "all" | CampaignRow["status"]; label: string }[] = [
  { id: "all", label: "All" },
  { id: "draft", label: "Drafts" },
  { id: "scheduled", label: "Scheduled" },
  { id: "sent", label: "Sent" },
];

function formatMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

export default function CampaignsRoute() {
  const { rows, metrics } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const [tab, setTab] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const { mode, setMode } = useSetIndexFiltersMode();

  const counts = useMemo(
    () => ({
      all: rows.length,
      draft: rows.filter((r) => r.status === "draft").length,
      scheduled: rows.filter((r) => r.status === "scheduled").length,
      sent: rows.filter((r) => r.status === "sent").length,
    }),
    [rows],
  );

  const visible = useMemo(() => {
    const id = TABS[tab].id;
    return id === "all" ? rows : rows.filter((r) => r.status === id);
  }, [rows, tab]);

  return (
    <Page
      title="Campaigns"
      subtitle="One-off WhatsApp broadcasts to a segment. For repeatable sends, use Automations."
      primaryAction={{ content: "Create campaign", onAction: () => setCreateOpen(true) }}
    >
      <BlockStack gap="400">
        <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
          <MetricCard
            label="Messages sent"
            value={metrics.messagesSent ? metrics.messagesSent.toLocaleString() : "—"}
            sub="Last 30 days"
          />
          <MetricCard
            label="Read rate"
            value={metrics.messagesSent ? `${metrics.readRate}%` : "—"}
            sub="Of delivered messages"
          />
          <MetricCard
            label="Revenue from campaigns"
            value={metrics.revenueCents ? formatMoney(metrics.revenueCents) : "—"}
            sub={metrics.orders ? `${metrics.orders} orders` : "Attributed"}
          />
          <MetricCard
            label="Opt-out rate"
            value={`${metrics.optOutRate}%`}
            sub="Healthy: under 1%"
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
            tabs={TABS.map((t, i) => ({
              id: t.id,
              content: `${t.label} ${counts[t.id as keyof typeof counts] ?? ""}`.trim(),
              index: i,
            }))}
            selected={tab}
            onSelect={setTab}
            canCreateNewView={false}
            filters={[]}
            onClearAll={() => undefined}
          />
          <IndexTable
            resourceName={{ singular: "campaign", plural: "campaigns" }}
            itemCount={visible.length}
            selectable={false}
            emptyState={
              <Box padding="800">
                <EmptyState
                  heading="No campaigns yet"
                  image={EMPTY_ILLUSTRATION}
                  action={{ content: "Create campaign", onAction: () => setCreateOpen(true) }}
                >
                  <p>
                    Broadcast an offer or announcement to an opted-in segment over
                    WhatsApp — high open rates, sent in a few clicks.
                  </p>
                </EmptyState>
              </Box>
            }
            headings={[
              { title: "Campaign" },
              { title: "Status" },
              { title: "Recipients", alignment: "end" },
              { title: "Read", alignment: "end" },
              { title: "Clicked", alignment: "end" },
              { title: "Revenue", alignment: "end" },
            ]}
          >
            {visible.map((c, i) => (
              <IndexTable.Row id={c.id} key={c.id} position={i}>
                <IndexTable.Cell>
                  <BlockStack gap="050">
                    <Text as="span" variant="bodyMd" fontWeight="semibold">{c.name}</Text>
                    <Text as="span" tone="subdued" variant="bodySm">{c.audience}</Text>
                  </BlockStack>
                </IndexTable.Cell>
                <IndexTable.Cell><StatusBadge status={c.status} /></IndexTable.Cell>
                <IndexTable.Cell>
                  <Text as="span" variant="bodyMd" alignment="end" numeric>
                    {c.recipients ? c.recipients.toLocaleString() : "—"}
                  </Text>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  <Text as="span" variant="bodyMd" alignment="end" numeric>
                    {c.readRate === null ? "—" : `${c.readRate}%`}
                  </Text>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  <Text as="span" variant="bodyMd" alignment="end" numeric>
                    {c.clickRate === null ? "—" : `${c.clickRate}%`}
                  </Text>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  <Text as="span" variant="bodyMd" alignment="end" numeric>
                    {c.revenueCents ? formatMoney(c.revenueCents) : "—"}
                  </Text>
                </IndexTable.Cell>
              </IndexTable.Row>
            ))}
          </IndexTable>
        </Card>
      </BlockStack>

      <CreateCampaignModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          toast.success("Draft campaign created.");
        }}
      />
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

function StatusBadge({ status }: { status: CampaignRow["status"] }) {
  switch (status) {
    case "sent":
      return <Badge tone="success">Sent</Badge>;
    case "sending":
      return <Badge tone="attention">Sending</Badge>;
    case "scheduled":
      return <Badge tone="info">Scheduled</Badge>;
    case "failed":
      return <Badge tone="critical">Failed</Badge>;
    default:
      return <Badge>Draft</Badge>;
  }
}

function CreateCampaignModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const toast = useAppToast();
  const fetcher = useFetcher<{ ok: boolean; error?: string; created?: boolean }>();
  const [name, setName] = useState("");

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.created) {
        setName("");
        onCreated();
      } else if (!fetcher.data.ok) {
        toast.error(fetcher.data.error ?? "Couldn’t create campaign.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create campaign"
      primaryAction={{
        content: "Create draft",
        loading: fetcher.state !== "idle",
        onAction: () => fetcher.submit({ intent: "create", name }, { method: "POST" }),
      }}
      secondaryActions={[{ content: "Cancel", onAction: onClose }]}
    >
      <Modal.Section>
        <BlockStack gap="300">
          <Text as="p" tone="subdued" variant="bodyMd">
            Name your broadcast to get started. You’ll pick the segment, template and
            schedule when the send flow is wired up — for now it saves as a draft.
          </Text>
          <TextField
            label="Campaign name"
            autoComplete="off"
            value={name}
            onChange={setName}
            placeholder="e.g. Eid sale · 20% off"
          />
          <Text as="p" tone="subdued" variant="bodySm">
            Campaigns only send to contacts with documented opt-in — everyone else is
            skipped to protect your WhatsApp quality rating.
          </Text>
        </BlockStack>
      </Modal.Section>
    </Modal>
  );
}
