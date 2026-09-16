import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import {
  Badge,
  Banner,
  BlockStack,
  Box,
  Card,
  EmptyState,
  IndexFilters,
  IndexTable,
  InlineGrid,
  Modal,
  Page,
  Select,
  Text,
  TextField,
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
import {
  countSubscribed,
  createCampaign,
  listCampaigns,
  markCampaignScheduled,
  sendCampaign,
  type CampaignRow,
} from "../lib/campaigns.server";
import { enqueueJob } from "../lib/scheduler.server";
import { segmentOptions } from "../lib/segments.server";

const EMPTY_ILLUSTRATION = "/empty-state.svg";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const [{ rows, metrics }, subscribedCount, segments, templatesResult] = await Promise.all([
    listCampaigns(shop),
    countSubscribed(shop),
    segmentOptions(shop),
    fetchMetaTemplates(shop).catch(() => ({ ok: false as const, error: "unreachable" })),
  ]);
  const templates = templatesResult.ok
    ? templatesResult.templates
        .filter((t) => t.status === "approved")
        .map((t) => ({
          name: t.name,
          language: t.language,
          sampleValues: t.sampleValues ?? {},
          sendSpec: t.sendSpec,
        }))
    : [];
  const templatesError = templatesResult.ok
    ? null
    : `Couldn’t load templates from Meta: ${templatesResult.error}`;
  return { rows, metrics, subscribedCount, segments, templates, templatesError };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const form = await request.formData();
  const intent = String(form.get("intent"));

  if (intent === "create") {
    const name = String(form.get("name") ?? "").trim();
    const segmentId = String(form.get("segmentId") ?? "") || null;
    if (!name) return { ok: false, error: "Give the campaign a name." };
    await createCampaign(shop, { name, segmentId });
    return { ok: true, created: true };
  }

  if (intent === "send_campaign") {
    const campaignId = String(form.get("campaignId") ?? "");
    const template = String(form.get("template") ?? "");
    const language = String(form.get("language") ?? "en_US");
    const scheduleAt = String(form.get("scheduleAt") ?? "");
    let variables: string[] = [];
    try {
      variables = JSON.parse(String(form.get("variables") ?? "[]"));
    } catch {
      variables = [];
    }
    let header: { type: "text" | "image" | "video" | "document"; value: string } | undefined;
    const rawHeader = String(form.get("header") ?? "");
    if (rawHeader) {
      try {
        const h = JSON.parse(rawHeader);
        if (h?.type && h?.value) header = h;
      } catch {
        /* ignore */
      }
    }
    let buttons: { subType: string; index: string; parameters: unknown[] }[] = [];
    try {
      const b = JSON.parse(String(form.get("buttons") ?? "[]"));
      if (Array.isArray(b)) buttons = b;
    } catch {
      /* ignore */
    }
    if (!template) return { ok: false, error: "Pick a template." };

    // Schedule for later → enqueue a job the poller sends at runAt. The job
    // queue only carries body variables, so rich (media/button) templates can't
    // be scheduled yet — send those now instead.
    if (scheduleAt) {
      if (header || buttons.length) {
        return { ok: false, error: "Media/button templates can't be scheduled yet — send now instead." };
      }
      const runAt = new Date(scheduleAt);
      if (Number.isNaN(runAt.getTime()) || runAt.getTime() < Date.now()) {
        return { ok: false, error: "Pick a future date/time to schedule." };
      }
      await markCampaignScheduled(shop, { campaignId, template, runAt });
      await enqueueJob({
        shop,
        kind: "campaign_send",
        campaignId,
        templateName: template,
        language,
        variables,
        runAt,
      });
      return { ok: true, scheduled: true };
    }

    const result = await sendCampaign(shop, { campaignId, template, language, variables, header, buttons });
    return { ok: result.ok, sent: result.sent, failed: result.failed, capped: result.capped, error: result.error };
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
  const { rows, metrics, segments, templates, templatesError } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const [tab, setTab] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [sendTarget, setSendTarget] = useState<CampaignRow | null>(null);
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

  const pager = usePagination(visible, 10, tab);

  return (
    <Page
      fullWidth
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
            itemCount={pager.pageItems.length}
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
            {pager.pageItems.map((c, i) => (
              <IndexTable.Row
                id={c.id}
                key={c.id}
                position={i}
                onClick={
                  c.status === "draft" || c.status === "scheduled" || c.status === "failed"
                    ? () => setSendTarget(c)
                    : undefined
                }
              >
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
          <TablePagination
            pageSize={pager.pageSize}
            onPageSize={pager.setPageSize}
            hasPrevious={pager.hasPrevious}
            hasNext={pager.hasNext}
            onPrevious={pager.onPrevious}
            onNext={pager.onNext}
            label={pager.label}
            total={visible.length}
          />
        </Card>
      </BlockStack>

      <CreateCampaignModal
        open={createOpen}
        segments={segments}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          toast.success("Draft campaign created.");
        }}
      />

      <SendCampaignModal
        campaign={sendTarget}
        templates={templates}
        templatesError={templatesError}
        onClose={() => setSendTarget(null)}
      />
    </Page>
  );
}

function SendCampaignModal({
  campaign,
  templates,
  templatesError,
  onClose,
}: {
  campaign: CampaignRow | null;
  templates: { name: string; language: string; sampleValues: Record<string, string>; sendSpec?: TemplateSendSpec }[];
  templatesError: string | null;
  onClose: () => void;
}) {
  const subscribedCount = campaign?.recipientCount ?? 0;
  const toast = useAppToast();
  const fetcher = useFetcher<{ ok: boolean; sent?: number; failed?: number; capped?: boolean; scheduled?: boolean; error?: string }>();
  const sending = fetcher.state !== "idle";
  const [templateName, setTemplateName] = useState("");
  const [params, setParams] = useState<ParamValues>(() => initParamValues(undefined));
  const [when, setWhen] = useState<"now" | "later">("now");
  const [scheduleAt, setScheduleAt] = useState("");

  const selected = useMemo(
    () => templates.find((t) => t.name === templateName) ?? null,
    [templates, templateName],
  );

  // Rich (media/button) templates can't be scheduled — the job queue only
  // carries body variables.
  const needsRich = Boolean(
    selected?.sendSpec &&
      (["IMAGE", "VIDEO", "DOCUMENT"].includes(selected.sendSpec.headerFormat) ||
        selected.sendSpec.headerHasVar ||
        selected.sendSpec.buttons.some((b) => b.needsParam)),
  );

  useEffect(() => {
    if (campaign) setTemplateName(templates[0]?.name ?? "");
  }, [campaign, templates]);

  useEffect(() => {
    if (selected) setParams(initParamValues(selected.sendSpec, selected.sampleValues));
  }, [selected]);

  // A rich template forces "send now" (can't be scheduled).
  useEffect(() => {
    if (needsRich) setWhen("now");
  }, [needsRich]);

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.ok) {
        if (fetcher.data.scheduled) {
          toast.success("Campaign scheduled.");
        } else {
          toast.success(
            `Sent to ${fetcher.data.sent} contact${fetcher.data.sent === 1 ? "" : "s"}` +
              (fetcher.data.failed ? `, ${fetcher.data.failed} failed` : "") +
              (fetcher.data.capped ? " (capped at 200 — use a queue for larger lists)" : "") +
              ".",
          );
        }
        onClose();
      } else {
        toast.error(fetcher.data.error ?? "Send failed.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  const send = () => {
    if (!campaign || !selected) return;
    const args = buildOutboundArgs(selected.sendSpec, params);
    fetcher.submit(
      {
        intent: "send_campaign",
        campaignId: campaign.id,
        template: selected.name,
        language: selected.language,
        variables: JSON.stringify(args.variables),
        header: args.header ? JSON.stringify(args.header) : "",
        buttons: JSON.stringify(args.buttons),
        scheduleAt: when === "later" ? scheduleAt : "",
      },
      { method: "POST" },
    );
  };

  const noTemplates = templates.length === 0;
  const noRecipients = subscribedCount === 0;

  return (
    <Modal
      open={campaign !== null}
      onClose={onClose}
      title="Send campaign"
      primaryAction={{
        content: noRecipients
          ? "No recipients"
          : when === "later"
            ? "Schedule"
            : `Send to ${subscribedCount}`,
        onAction: send,
        loading: sending,
        disabled:
          noTemplates ||
          !selected ||
          noRecipients ||
          Boolean(templatesError) ||
          !paramsComplete(selected?.sendSpec, params) ||
          (when === "later" && !scheduleAt),
      }}
      secondaryActions={[{ content: "Cancel", onAction: onClose }]}
    >
      {campaign ? (
        <Modal.Section>
          <BlockStack gap="400">
            <BlockStack gap="100">
              <Text as="span" variant="bodyMd" fontWeight="semibold">{campaign.name}</Text>
              <Text as="span" tone="subdued" variant="bodySm">
                Audience: all opted-in contacts · {subscribedCount.toLocaleString()} recipient
                {subscribedCount === 1 ? "" : "s"}
              </Text>
            </BlockStack>

            <Banner tone="info">
              <p>
                This sends only to contacts with documented opt-in. Everyone else is
                skipped to protect your WhatsApp quality rating.
              </p>
            </Banner>

            {templatesError ? (
              <Banner tone="critical" title="Couldn’t load templates">
                <p>{templatesError} Check the WhatsApp connection and reload.</p>
              </Banner>
            ) : noRecipients ? (
              <Banner tone="warning">
                <p>
                  No opted-in contacts yet. Mark contacts subscribed (Contacts → select →
                  Mark subscribed) before broadcasting.
                </p>
              </Banner>
            ) : noTemplates ? (
              <Banner tone="critical">
                <p>No approved templates found. Create and get one approved first.</p>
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

                <Select
                  label="When to send"
                  options={
                    needsRich
                      ? [{ label: "Send now", value: "now" }]
                      : [
                          { label: "Send now", value: "now" },
                          { label: "Schedule for later", value: "later" },
                        ]
                  }
                  value={when}
                  onChange={(v) => setWhen(v as "now" | "later")}
                  helpText={needsRich ? "Media/button templates can only be sent now." : undefined}
                />
                {when === "later" ? (
                  <TextField
                    label="Send at"
                    type="datetime-local"
                    autoComplete="off"
                    value={scheduleAt}
                    onChange={setScheduleAt}
                    helpText="The scheduler sends it at this time (your server's local time)."
                  />
                ) : null}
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
  segments,
  onClose,
  onCreated,
}: {
  open: boolean;
  segments: { id: string; label: string; count: number }[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const toast = useAppToast();
  const fetcher = useFetcher<{ ok: boolean; error?: string; created?: boolean }>();
  const [name, setName] = useState("");
  const [segmentId, setSegmentId] = useState("");

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.created) {
        setName("");
        setSegmentId("");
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
        onAction: () => fetcher.submit({ intent: "create", name, segmentId }, { method: "POST" }),
      }}
      secondaryActions={[{ content: "Cancel", onAction: onClose }]}
    >
      <Modal.Section>
        <BlockStack gap="300">
          <Text as="p" tone="subdued" variant="bodyMd">
            Name your broadcast and choose who it targets. You’ll pick the template
            and schedule when you send it.
          </Text>
          <TextField
            label="Campaign name"
            autoComplete="off"
            value={name}
            onChange={setName}
            placeholder="e.g. Eid sale · 20% off"
          />
          <Select
            label="Audience"
            value={segmentId}
            onChange={setSegmentId}
            options={[
              { label: "All opted-in contacts", value: "" },
              ...segments.map((s) => ({ label: s.label, value: s.id })),
            ]}
            helpText="Create segments in the Segments page to target subsets."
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
