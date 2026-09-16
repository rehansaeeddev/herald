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
import { fetchMetaTemplates } from "../lib/templates.server";
import {
  configureAutomation,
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
  const [{ rows, metrics }, templatesResult] = await Promise.all([
    listAutomations(session.shop),
    fetchMetaTemplates(session.shop).catch(() => ({ ok: false as const, error: "unreachable" })),
  ]);
  // Body-only approved templates the auto-sender can handle (no media/buttons).
  // Auto-fire sends with no interactive param collection, so only offer
  // templates that need none: no media header, no header variable, no
  // param-requiring buttons (body variables are fine — filled from samples).
  const templates = templatesResult.ok
    ? templatesResult.templates
        .filter((t) => t.status === "approved")
        .filter((t) => {
          const s = t.sendSpec;
          if (!s) return true;
          const mediaHeader = ["IMAGE", "VIDEO", "DOCUMENT"].includes(s.headerFormat);
          // No params of any kind — auto-fire can't collect them per send.
          return (
            !mediaHeader &&
            !s.headerHasVar &&
            s.bodyVars.length === 0 &&
            !s.buttons.some((b) => b.needsParam)
          );
        })
        .map((t) => ({ name: t.name, language: t.language }))
    : [];
  return { rows, metrics, templates };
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
    const templateName = String(form.get("templateName") ?? "") || undefined;
    const delayMinutes = Number(form.get("delayMinutes") ?? 60);
    const language = String(form.get("language") ?? "en_US");
    if (!name) return { ok: false, error: "Give your automation a name." };
    await createAutomation(shop, { name, trigger, category, templateName, delayMinutes, language });
    return { ok: true, created: true };
  }

  // Configure an existing automation's template + delay, and optionally activate.
  if (intent === "configure") {
    const id = String(form.get("id") ?? "");
    const templateName = String(form.get("templateName") ?? "");
    const delayMinutes = Number(form.get("delayMinutes") ?? 60);
    const language = String(form.get("language") ?? "en_US");
    const activate = String(form.get("activate") ?? "") === "true";
    if (!id || !templateName) return { ok: false, error: "Pick a template." };
    await configureAutomation(shop, id, { templateName, delayMinutes, language });
    if (activate) await setAutomationStatus(shop, id, "active");
    return { ok: true, configured: true };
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
  const { rows, metrics, templates } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [configuring, setConfiguring] = useState<AutomationRow | null>(null);
  const statusFetcher = useFetcher();
  const pager = usePagination(rows, 10);

  const toggle = (row: AutomationRow) => {
    // A draft has no config yet — open the configure modal instead of toggling.
    if (row.status === "draft") {
      setConfiguring(row);
      return;
    }
    const next = row.status === "active" ? "paused" : "active";
    statusFetcher.submit({ intent: "set_status", id: row.id, status: next }, { method: "POST" });
  };

  return (
    <Page
      fullWidth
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
                <IndexTable.Row id={a.id} key={a.id} position={i} onClick={() => setConfiguring(a)}>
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
                    {/* stop row onClick (which opens Configure) from also firing */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      role="presentation"
                    >
                      <Button
                        size="slim"
                        pressed={a.status === "active"}
                        onClick={() => toggle(a)}
                      >
                        {a.status === "draft" ? "Set up" : a.status === "active" ? "On" : "Off"}
                      </Button>
                    </div>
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
        templates={templates}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          toast.success("Draft automation created.");
        }}
      />

      <ConfigureAutomationModal
        automation={configuring}
        templates={templates}
        onClose={() => setConfiguring(null)}
        onDone={(activated) => {
          setConfiguring(null);
          toast.success(activated ? "Automation activated." : "Automation saved.");
        }}
      />
    </Page>
  );
}

function ConfigureAutomationModal({
  automation,
  templates,
  onClose,
  onDone,
}: {
  automation: AutomationRow | null;
  templates: { name: string; language: string }[];
  onClose: () => void;
  onDone: (activated: boolean) => void;
}) {
  const toast = useAppToast();
  const fetcher = useFetcher<{ ok: boolean; error?: string; configured?: boolean }>();
  const busy = fetcher.state !== "idle";
  const [templateName, setTemplateName] = useState("");
  const [delay, setDelay] = useState("60");

  useEffect(() => {
    if (automation) {
      setTemplateName(templates[0]?.name ?? "");
      setDelay("60");
    }
  }, [automation, templates]);

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.configured) onDone(true);
      else if (!fetcher.data.ok) toast.error(fetcher.data.error ?? "Couldn’t save.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  const submit = (activate: boolean) => {
    if (!automation) return;
    const language = templates.find((t) => t.name === templateName)?.language ?? "en_US";
    fetcher.submit(
      {
        intent: "configure",
        id: automation.id,
        templateName,
        delayMinutes: delay,
        language,
        activate: String(activate),
      },
      { method: "POST" },
    );
  };

  const noTemplates = templates.length === 0;

  return (
    <Modal
      open={automation !== null}
      onClose={onClose}
      title={automation ? `Configure: ${automation.name}` : ""}
      primaryAction={{
        content: "Save & activate",
        onAction: () => submit(true),
        loading: busy,
        disabled: noTemplates || !templateName,
      }}
      secondaryActions={[
        { content: "Save as draft", onAction: () => submit(false), disabled: noTemplates || !templateName },
      ]}
    >
      <Modal.Section>
        <BlockStack gap="400">
          <Text as="p" tone="subdued" variant="bodyMd">
            Choose the approved template to send and how long to wait after the
            trigger. Activating it lets it auto-fire.
          </Text>
          {noTemplates ? (
            <Banner tone="critical">
              <p>No approved templates found. Get one approved in Templates first.</p>
            </Banner>
          ) : (
            <>
              <Select
                label="Template to send"
                options={templates.map((t) => ({ label: t.name, value: t.name }))}
                value={templateName}
                onChange={setTemplateName}
              />
              <Select
                label="Wait before sending"
                options={[
                  { label: "30 minutes", value: "30" },
                  { label: "1 hour", value: "60" },
                  { label: "3 hours", value: "180" },
                  { label: "24 hours", value: "1440" },
                ]}
                value={delay}
                onChange={setDelay}
              />
              <Banner tone="info">
                <p>
                  Fires only for opted-in-eligible checkouts with a phone, and stops
                  automatically if the customer completes the order.
                </p>
              </Banner>
            </>
          )}
        </BlockStack>
      </Modal.Section>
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
  templates,
  onClose,
  onCreated,
}: {
  open: boolean;
  templates: { name: string; language: string }[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const toast = useAppToast();
  const fetcher = useFetcher<{ ok: boolean; error?: string; created?: boolean }>();
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState(RECIPES[0].trigger);
  const [templateName, setTemplateName] = useState("");
  const [delay, setDelay] = useState("60");

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.created) {
        setName("");
        setTemplateName("");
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
          const language = templates.find((t) => t.name === templateName)?.language ?? "en_US";
          fetcher.submit(
            { intent: "create", name, trigger, category, templateName, delayMinutes: delay, language },
            { method: "POST" },
          );
        },
      }}
      secondaryActions={[{ content: "Cancel", onAction: onClose }]}
    >
      <Modal.Section>
        <BlockStack gap="300">
          <Text as="p" tone="subdued" variant="bodyMd">
            Pick a trigger, name it, and (optionally) choose the template + delay.
            It saves as a draft — activate it from the list to start auto-firing.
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
          <Select
            label="Template to send (optional)"
            value={templateName}
            onChange={setTemplateName}
            options={[
              { label: "— choose later —", value: "" },
              ...templates.map((t) => ({ label: t.name, value: t.name })),
            ]}
          />
          {templateName ? (
            <Select
              label="Wait before sending"
              value={delay}
              onChange={setDelay}
              options={[
                { label: "30 minutes", value: "30" },
                { label: "1 hour", value: "60" },
                { label: "3 hours", value: "180" },
                { label: "24 hours", value: "1440" },
              ]}
            />
          ) : null}
        </BlockStack>
      </Modal.Section>
    </Modal>
  );
}
