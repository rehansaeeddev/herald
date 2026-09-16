import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  EmptyState,
  IndexTable,
  InlineGrid,
  InlineStack,
  Modal,
  Page,
  Select,
  Text,
  TextField,
} from "@shopify/polaris";
import { useEffect, useState } from "react";

import { authenticate } from "../shopify.server";
import { useAppToast } from "../hooks/useAppToast";
import { usePagination } from "../hooks/usePagination";
import { TablePagination } from "../components/TablePagination";
import {
  createAutomation,
  listAutomations,
  setAutomationStatus,
  type AutomationRow,
} from "../lib/automations.server";

const EMPTY_ILLUSTRATION = "/empty-state.svg";

// Recipe presets for the "Create" modal + the "Recommended" cards.
const RECIPES = [
  { trigger: "cart_abandoned", label: "Abandoned cart recovery", category: "recovery" },
  { trigger: "order_placed", label: "Order confirmation", category: "transactional" },
  { trigger: "order_fulfilled", label: "Shipping update", category: "transactional" },
  { trigger: "back_in_stock", label: "Back in stock", category: "recovery" },
  { trigger: "tagged_vip", label: "VIP welcome", category: "custom" },
];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const { rows, metrics } = await listAutomations(session.shop);
  return { rows, metrics };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const form = await request.formData();
  const intent = String(form.get("intent"));

  if (intent === "set_status") {
    const id = String(form.get("id") ?? "");
    const status = String(form.get("status") ?? "") as "active" | "paused";
    if (id && (status === "active" || status === "paused")) {
      await setAutomationStatus(shop, id, status);
    }
    return { ok: true };
  }

  if (intent === "create") {
    const name = String(form.get("name") ?? "").trim();
    const trigger = String(form.get("trigger") ?? "cart_abandoned");
    const category = String(form.get("category") ?? "custom");
    if (!name) return { ok: false, error: "Give your automation a name." };
    await createAutomation(shop, { name, trigger, category });
    return { ok: true, created: true };
  }

  return { ok: false, error: "Unknown action." };
};

function formatMoney(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
}

function compact(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}K` : String(n);
}

export default function AutomationsRoute() {
  const { rows, metrics } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const [createOpen, setCreateOpen] = useState(false);
  const statusFetcher = useFetcher();
  const pager = usePagination(rows, 10);

  const toggle = (row: AutomationRow) => {
    const next = row.status === "active" ? "paused" : "active";
    statusFetcher.submit({ intent: "set_status", id: row.id, status: next }, { method: "POST" });
  };

  return (
    <Page
      title="Automations"
      subtitle="Message sequences Herald sends on your behalf."
      primaryAction={{ content: "Create automation", onAction: () => setCreateOpen(true) }}
    >
      <BlockStack gap="400">
        <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
          <MetricCard
            label="Revenue from automations"
            value={metrics.revenueCents ? formatMoney(metrics.revenueCents) : "—"}
            sub="All time"
          />
          <MetricCard
            label="Messages sent"
            value={metrics.messagesSent ? compact(metrics.messagesSent) : "—"}
            sub={metrics.messagesSent ? "Delivered over WhatsApp" : "No data yet"}
          />
          <MetricCard
            label="Orders influenced"
            value={metrics.ordersInfluenced ? String(metrics.ordersInfluenced) : "—"}
            sub="Recovered and confirmed"
          />
          <MetricCard
            label="Running now"
            value={`${metrics.activeCount} of ${metrics.totalCount}`}
            sub="Active automations"
          />
        </InlineGrid>

        <Card padding="0">
          {rows.length === 0 ? (
            <Box padding="800">
              <EmptyState
                heading="No automations yet"
                image={EMPTY_ILLUSTRATION}
                action={{ content: "Create automation", onAction: () => setCreateOpen(true) }}
              >
                <p>
                  Automations send the right WhatsApp message at the right moment —
                  cart recovery, order updates, COD confirmation — without you lifting
                  a finger.
                </p>
              </EmptyState>
            </Box>
          ) : (
            <IndexTable
              resourceName={{ singular: "automation", plural: "automations" }}
              itemCount={pager.pageItems.length}
              selectable={false}
              headings={[
                { title: "Automation" },
                { title: "Status" },
                { title: "Sent", alignment: "end" },
                { title: "Read", alignment: "end" },
                { title: "Clicked", alignment: "end" },
                { title: "Revenue", alignment: "end" },
                { title: "On" },
              ]}
            >
              {pager.pageItems.map((a, i) => (
                <IndexTable.Row id={a.id} key={a.id} position={i}>
                  <IndexTable.Cell>
                    <BlockStack gap="050">
                      <Text as="span" variant="bodyMd" fontWeight="semibold">{a.name}</Text>
                      <Text as="span" tone="subdued" variant="bodySm">{a.description}</Text>
                    </BlockStack>
                  </IndexTable.Cell>
                  <IndexTable.Cell><StatusBadge status={a.status} /></IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodyMd" alignment="end" numeric>
                      {a.sends ? a.sends.toLocaleString() : "—"}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodyMd" alignment="end" numeric>
                      {a.readRate === null ? "—" : `${a.readRate}%`}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodyMd" alignment="end" numeric>
                      {a.clickRate === null ? "—" : `${a.clickRate}%`}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Text as="span" variant="bodyMd" alignment="end" numeric>
                      {a.revenueCents ? formatMoney(a.revenueCents) : "—"}
                    </Text>
                  </IndexTable.Cell>
                  <IndexTable.Cell>
                    <Button
                      size="slim"
                      pressed={a.status === "active"}
                      disabled={a.status === "draft"}
                      onClick={() => toggle(a)}
                    >
                      {a.status === "active" ? "On" : "Off"}
                    </Button>
                  </IndexTable.Cell>
                </IndexTable.Row>
              ))}
            </IndexTable>
          )}
          <TablePagination
            pageSize={pager.pageSize}
            onPageSize={pager.setPageSize}
            hasPrevious={pager.hasPrevious}
            hasNext={pager.hasNext}
            onPrevious={pager.onPrevious}
            onNext={pager.onNext}
            label={pager.label}
            total={rows.length}
          />
        </Card>

        {/* Recommended recipes to add. */}
        <Card>
          <BlockStack gap="300">
            <Text as="h2" variant="headingSm">Recommended for your store</Text>
            <InlineGrid columns={{ xs: 1, md: 2 }} gap="400">
              <RecommendedCard
                title="Browse abandonment"
                body="Nudge shoppers who keep looking at the same product but don’t add to cart."
                recipe={RECIPES[3]}
              />
              <RecommendedCard
                title="Welcome message"
                body="Say hello and share a first-order code right after someone opts in."
                recipe={RECIPES[4]}
              />
            </InlineGrid>
          </BlockStack>
        </Card>
      </BlockStack>

      <CreateAutomationModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          toast.success("Draft automation created.");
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

function StatusBadge({ status }: { status: AutomationRow["status"] }) {
  if (status === "active") return <Badge tone="success">Active</Badge>;
  if (status === "paused") return <Badge tone="warning">Paused</Badge>;
  return <Badge>Draft</Badge>;
}

function RecommendedCard({
  title,
  body,
  recipe,
}: {
  title: string;
  body: string;
  recipe: { trigger: string; label: string; category: string };
}) {
  const toast = useAppToast();
  const fetcher = useFetcher<{ ok: boolean }>();
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) toast.success(`Draft "${title}" created.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);
  return (
    <Box background="bg-surface-secondary" borderRadius="300" padding="400">
      <BlockStack gap="200">
        <Text as="h3" variant="headingSm">{title}</Text>
        <Text as="p" tone="subdued" variant="bodySm">{body}</Text>
        <InlineStack>
          <Button
            onClick={() =>
              fetcher.submit(
                { intent: "create", name: title, trigger: recipe.trigger, category: recipe.category },
                { method: "POST" },
              )
            }
            loading={fetcher.state !== "idle"}
          >
            Set up
          </Button>
        </InlineStack>
      </BlockStack>
    </Box>
  );
}

function CreateAutomationModal({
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
  const [trigger, setTrigger] = useState(RECIPES[0].trigger);

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.created) {
        setName("");
        onCreated();
      } else if (!fetcher.data.ok) {
        toast.error(fetcher.data.error ?? "Couldn’t create automation.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create automation"
      primaryAction={{
        content: "Create draft",
        loading: fetcher.state !== "idle",
        onAction: () => {
          const category = RECIPES.find((r) => r.trigger === trigger)?.category ?? "custom";
          fetcher.submit({ intent: "create", name, trigger, category }, { method: "POST" });
        },
      }}
      secondaryActions={[{ content: "Cancel", onAction: onClose }]}
    >
      <Modal.Section>
        <BlockStack gap="300">
          <Text as="p" tone="subdued" variant="bodyMd">
            Pick what triggers it and give it a name. It starts as a draft — you can
            turn it on once the send engine is wired up.
          </Text>
          <TextField
            label="Name"
            autoComplete="off"
            value={name}
            onChange={setName}
            placeholder="e.g. Post-purchase review request"
          />
          <Select
            label="Trigger"
            value={trigger}
            onChange={setTrigger}
            options={RECIPES.map((r) => ({ label: r.label, value: r.trigger }))}
          />
        </BlockStack>
      </Modal.Section>
    </Modal>
  );
}
