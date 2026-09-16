import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, useNavigate } from "react-router";
import {
  Badge,
  BlockStack,
  Banner,
  Box,
  Button,
  Card,
  IndexFilters,
  IndexTable,
  InlineStack,
  Link,
  Modal,
  Page,
  Select,
  Text,
  TextField,
  useIndexResourceState,
  useSetIndexFiltersMode,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useEffect, useMemo, useState } from "react";

import { authenticate } from "../shopify.server";
import { useAppToast } from "../hooks/useAppToast";
import {
  STATUS_META,
  TEMPLATES,
  extractVariables,
  sampleValueFor,
  type Template,
  type TemplateCategory,
  type TemplateStatus,
} from "../lib/templates.data";
import {
  createMetaTemplate,
  deleteMetaTemplate,
  fetchMetaTemplates,
  listDrafts,
  saveDraft,
} from "../lib/templates.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const [result, drafts] = await Promise.all([
    fetchMetaTemplates(session.shop),
    listDrafts(session.shop),
  ]);
  if (result.ok) {
    return {
      templates: [...drafts, ...result.templates],
      source: "meta" as const,
      syncError: null,
    };
  }
  // Not connected or Meta unreachable → show the sample catalog so the page
  // still demonstrates the module. Local drafts still show either way.
  return {
    templates: [...drafts, ...TEMPLATES],
    source: "sample" as const,
    syncError: result.error,
  };
};

type TemplatesActionResult =
  | { intent: "bulk_delete"; ok: boolean; deleted: number; failed: number }
  | { intent: "create"; ok: boolean; error?: string | null }
  | { intent: "save_draft"; ok: boolean; error?: string | null };

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  if (intent === "bulk_delete") {
    let names: string[] = [];
    try {
      const parsed = JSON.parse(String(form.get("names") ?? "[]"));
      if (Array.isArray(parsed)) names = parsed.map((n) => String(n));
    } catch {
      // no-op — empty names below
    }
    const results = await Promise.all(
      names.map((n) => deleteMetaTemplate(session.shop, n)),
    );
    const failed = results.filter((r) => !r.ok).length;
    return {
      intent: "bulk_delete",
      ok: failed === 0,
      deleted: names.length - failed,
      failed,
    } satisfies TemplatesActionResult;
  }

  if (intent === "create") {
    let payload: Parameters<typeof createMetaTemplate>[1];
    try {
      payload = JSON.parse(String(form.get("payload") ?? "{}"));
    } catch {
      return { intent: "create", ok: false, error: "Invalid template data." } satisfies TemplatesActionResult;
    }
    const res = await createMetaTemplate(session.shop, payload);
    return {
      intent: "create",
      ok: res.ok,
      error: res.ok ? null : res.error,
    } satisfies TemplatesActionResult;
  }

  if (intent === "save_draft") {
    let payload: Parameters<typeof saveDraft>[1];
    try {
      payload = JSON.parse(String(form.get("payload") ?? "{}"));
    } catch {
      return { intent: "save_draft", ok: false, error: "Invalid draft data." } satisfies TemplatesActionResult;
    }
    const res = await saveDraft(session.shop, payload);
    return {
      intent: "save_draft",
      ok: res.ok,
      error: res.ok ? null : res.error,
    } satisfies TemplatesActionResult;
  }

  return { intent: "bulk_delete", ok: false, deleted: 0, failed: 0 } satisfies TemplatesActionResult;
};

/** Tabs across the top: All + one per status. `status: null` = no filter. */
const TABS: { label: string; status: TemplateStatus | null }[] = [
  { label: "All", status: null },
  { label: "Approved", status: "approved" },
  { label: "In review", status: "in_review" },
  { label: "Rejected", status: "rejected" },
  { label: "Drafts", status: "draft" },
];

type SortKey = "updated" | "name" | "usedIn";
type SortDir = "asc" | "desc";

// IndexTable heading indices we allow sorting on (Template / Used in / Updated).
const COL_INDEX: Record<SortKey, number> = { name: 0, usedIn: 4, updated: 5 };

function statusBadge(status: TemplateStatus) {
  const meta = STATUS_META[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export default function TemplatesRoute() {
  const { templates, source, syncError } = useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const toast = useAppToast();
  const fetcher = useFetcher<TemplatesActionResult>();
  const busy = fetcher.state !== "idle";
  const [showBulkDelete, setShowBulkDelete] = useState(false);

  const [selectedTab, setSelectedTab] = useState(0);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("updated");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const { mode, setMode } = useSetIndexFiltersMode();

  // Create-template modal (App Bridge title bar primary action).
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Marketing");
  const [newLanguage, setNewLanguage] = useState("English");
  const [newBody, setNewBody] = useState("");
  const [newValues, setNewValues] = useState<Record<string, string>>({});
  const newVars = useMemo(() => extractVariables(newBody), [newBody]);

  const rejectedCount = useMemo(
    () => templates.filter((t) => t.status === "rejected").length,
    [templates],
  );

  // Tab labels carry their live count, e.g. "All 16", "Approved 13".
  const tabs = useMemo(
    () =>
      TABS.map(({ label, status }) => {
        const count =
          status === null
            ? templates.length
            : templates.filter((t) => t.status === status).length;
        return { id: `tab-${label}`, content: `${label} ${count}` };
      }),
    [templates],
  );

  const shown = useMemo(() => {
    const status = TABS[selectedTab]?.status ?? null;
    const q = query.trim().toLowerCase();

    let list = templates.filter((t) => {
      if (status && t.status !== status) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.body.toLowerCase().includes(q))
        return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") cmp = a.name.localeCompare(b.name);
      else if (sortKey === "usedIn") cmp = (a.usedIn ?? -1) - (b.usedIn ?? -1);
      else cmp = a.updatedRank - b.updatedRank;
      return sortDir === "asc" ? cmp : -cmp;
    });

    return list;
  }, [templates, selectedTab, query, sortKey, sortDir]);

  const resourceName = { singular: "template", plural: "templates" };
  const { selectedResources, allResourcesSelected, handleSelectionChange, clearSelection } =
    useIndexResourceState(shown as unknown as { [key: string]: unknown }[]);

  const confirmBulkDelete = () =>
    fetcher.submit(
      { intent: "bulk_delete", names: JSON.stringify(selectedResources) },
      { method: "post" },
    );

  // Toast action results (bulk delete / create submit) when they land.
  useEffect(() => {
    const data = fetcher.data;
    if (!data || fetcher.state !== "idle") return;
    if (data.intent === "bulk_delete") {
      if (data.deleted > 0) {
        toast.success(`Deleted ${data.deleted} template${data.deleted === 1 ? "" : "s"}.`);
      }
      if (data.failed > 0) {
        toast.error(`${data.failed} couldn't be deleted.`);
      }
      setShowBulkDelete(false);
      clearSelection();
    } else if (data.intent === "create") {
      if (data.ok) {
        toast.success(`"${newName}" submitted to Meta for review.`);
        setShowNew(false);
        setNewName("");
        setNewBody("");
        setNewValues({});
      } else {
        toast.error(data.error ?? "Couldn't submit the template.");
      }
    } else if (data.intent === "save_draft") {
      if (data.ok) {
        toast.success("Draft saved.");
        setShowNew(false);
        setNewName("");
        setNewBody("");
        setNewValues({});
      } else {
        toast.error(data.error ?? "Couldn't save the draft.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.data, fetcher.state]);

  const sortOptions: {
    label: string;
    value: `${string} asc` | `${string} desc`;
    directionLabel: string;
  }[] = [
    { label: "Updated", value: "updated desc", directionLabel: "Newest first" },
    { label: "Updated", value: "updated asc", directionLabel: "Oldest first" },
    { label: "Template name", value: "name asc", directionLabel: "A–Z" },
    { label: "Template name", value: "name desc", directionLabel: "Z–A" },
    { label: "Used in", value: "usedIn desc", directionLabel: "Most used" },
    { label: "Used in", value: "usedIn asc", directionLabel: "Least used" },
  ];

  const applySort = (value: string) => {
    const [key, dir] = value.split(" ") as [SortKey, SortDir];
    setSortKey(key);
    setSortDir(dir);
  };

  const submitNew = () => {
    if (!newName.trim() || !newBody.trim()) {
      toast.error("Name and body are required.");
      return;
    }
    fetcher.submit(
      {
        intent: "create",
        payload: JSON.stringify({
          name: newName.trim(),
          category: newCategory as TemplateCategory,
          language: newLanguage,
          body: newBody,
          values: newValues,
        }),
      },
      { method: "post" },
    );
  };

  const saveDraftNew = () => {
    if (!newName.trim() || !newBody.trim()) {
      toast.error("Name and body are required.");
      return;
    }
    fetcher.submit(
      {
        intent: "save_draft",
        payload: JSON.stringify({
          name: newName.trim(),
          category: newCategory,
          language: newLanguage,
          body: newBody,
          values: newValues,
        }),
      },
      { method: "post" },
    );
  };

  const rowMarkup = shown.map((t: Template, index) => (
    <IndexTable.Row
      id={t.id}
      key={t.id}
      position={index}
      selected={selectedResources.includes(t.id)}
      onClick={() => navigate(`/app/templates/${t.id}`)}
    >
      <IndexTable.Cell>
        <div style={{ maxWidth: 640, paddingBlock: 2 }}>
          <Link onClick={() => navigate(`/app/templates/${t.id}`)}>
            {t.name}
          </Link>
          <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            <Text as="span" variant="bodySm" tone="subdued">
              {t.status === "rejected" && t.rejectedReason ? t.rejectedReason : t.body}
            </Text>
          </div>
        </div>
      </IndexTable.Cell>
      <IndexTable.Cell>{statusBadge(t.status)}</IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodyMd">{t.category}</Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodyMd">{t.language}</Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodyMd" alignment="end">
          {t.usedIn ?? "—"}
        </Text>
      </IndexTable.Cell>
      <IndexTable.Cell>
        <Text as="span" variant="bodyMd" tone="subdued">{t.updatedLabel}</Text>
      </IndexTable.Cell>
    </IndexTable.Row>
  ));

  return (
    <Page fullWidth>
      <TitleBar title="Templates">
        <button variant="primary" onClick={() => setShowNew(true)}>
          Create template
        </button>
      </TitleBar>

      <BlockStack gap="400">
        <Banner tone="info" title="Meta approves every template before it can be sent">
          <p>
            Automations and campaigns can only use approved templates. Most are reviewed
            within minutes. Replies inside the 24-hour window don't need a template.
          </p>
        </Banner>

        {source === "sample" ? (
          <Banner tone="warning" title="Showing sample templates">
            <p>
              {syncError === "not_connected"
                ? "Connect WhatsApp to sync your approved templates from Meta."
                : "Couldn't sync templates from Meta right now — check your connection or refresh the access token. These are samples."}
            </p>
          </Banner>
        ) : null}

        {rejectedCount > 0 ? (
          <Banner
            tone="critical"
            title={`${rejectedCount} template${rejectedCount === 1 ? " was" : "s were"} rejected`}
          >
            <p>Open a rejected template to see Meta's reason, fix it and submit it again.</p>
          </Banner>
        ) : null}

        <Card padding="0">
          <IndexFilters
            queryValue={query}
            queryPlaceholder="Search templates"
            onQueryChange={setQuery}
            onQueryClear={() => setQuery("")}
            tabs={tabs}
            selected={selectedTab}
            onSelect={setSelectedTab}
            sortOptions={sortOptions}
            sortSelected={[`${sortKey} ${sortDir}`]}
            onSort={(value) => applySort(value[0])}
            filters={[]}
            appliedFilters={[]}
            onClearAll={() => setQuery("")}
            mode={mode}
            setMode={setMode}
            canCreateNewView={false}
            cancelAction={{ onAction: () => setQuery("") }}
            hideFilters
          />
          <IndexTable
            resourceName={resourceName}
            itemCount={shown.length}
            selectedItemsCount={allResourcesSelected ? "All" : selectedResources.length}
            onSelectionChange={handleSelectionChange}
            promotedBulkActions={[
              // `destructive` is honoured by BulkActionButton at runtime (red
              // button) but isn't on the public BulkAction type, so cast it.
              {
                content: "Delete",
                destructive: true,
                onAction: () => setShowBulkDelete(true),
              } as { content: string; destructive: boolean; onAction: () => void },
            ]}
            sortable={[true, false, false, false, true, true]}
            sortColumnIndex={COL_INDEX[sortKey]}
            sortDirection={sortDir === "asc" ? "ascending" : "descending"}
            onSort={(index, direction) => {
              const key = (Object.keys(COL_INDEX) as SortKey[]).find(
                (k) => COL_INDEX[k] === index,
              );
              if (!key) return;
              setSortKey(key);
              setSortDir(direction === "ascending" ? "asc" : "desc");
            }}
            headings={[
              { title: "Template" },
              { title: "Status" },
              { title: "Category" },
              { title: "Language" },
              { title: "Used in", alignment: "end" },
              { title: "Updated" },
            ]}
            emptyState={
              <Box padding="800">
                <BlockStack inlineAlign="center" gap="200">
                  <Text as="p" variant="bodyMd" tone="subdued">
                    No templates match this filter.
                  </Text>
                  <Button onClick={() => setShowNew(true)}>Create template</Button>
                </BlockStack>
              </Box>
            }
          >
            {rowMarkup}
          </IndexTable>
        </Card>
      </BlockStack>

      <Modal
        open={showBulkDelete}
        onClose={() => setShowBulkDelete(false)}
        title={`Delete ${selectedResources.length} template${selectedResources.length === 1 ? "" : "s"}?`}
        primaryAction={{
          content: "Delete",
          destructive: true,
          loading: busy,
          onAction: confirmBulkDelete,
        }}
        secondaryActions={[{ content: "Cancel", onAction: () => setShowBulkDelete(false) }]}
      >
        <Modal.Section>
          <Text as="p" variant="bodyMd">
            This removes the selected template{selectedResources.length === 1 ? "" : "s"} from
            your WhatsApp account for every language. Automations using them will stop sending
            until you pick another template. This can't be undone.
          </Text>
        </Modal.Section>
      </Modal>

      <Modal
        open={showNew}
        onClose={() => setShowNew(false)}
        title="Create template"
        primaryAction={{ content: "Submit for review", loading: busy, onAction: submitNew }}
        secondaryActions={[
          { content: "Save as draft", onAction: saveDraftNew, disabled: busy },
          { content: "Cancel", onAction: () => setShowNew(false) },
        ]}
      >
        <Modal.Section>
          <BlockStack gap="400">
            <TextField
              label="Template name"
              autoComplete="off"
              value={newName}
              onChange={setNewName}
              placeholder="lowercase_snake_case"
              helpText="Must be unique across your WhatsApp account. No spaces, no capitals."
            />
            <InlineStack gap="400" wrap>
              <div style={{ minWidth: 200, flex: 1 }}>
                <Select
                  label="Category"
                  value={newCategory}
                  onChange={setNewCategory}
                  options={["Marketing", "Utility", "Authentication"]}
                />
              </div>
              <div style={{ minWidth: 200, flex: 1 }}>
                <Select
                  label="Language"
                  value={newLanguage}
                  onChange={setNewLanguage}
                  options={["English", "Urdu", "Arabic", "Spanish"]}
                />
              </div>
            </InlineStack>
            <TextField
              label="Body"
              autoComplete="off"
              multiline={4}
              value={newBody}
              onChange={setNewBody}
              helpText="Use {{first_name}}, {{order_number}}… for variables. Don't start or end the message with a variable."
              maxLength={1024}
              showCharacterCount
            />
            {newVars.length ? (
              <BlockStack gap="200">
                <Text as="span" variant="bodySm" tone="subdued">
                  Example values — Meta reviews the template with these.
                </Text>
                {newVars.map((key) => (
                  <InlineStack key={key} gap="300" blockAlign="center" wrap={false}>
                    <div style={{ width: 130, flex: "0 0 auto" }}>
                      <Text as="span" variant="bodyMd" tone="success">
                        <code>{`{{${key}}}`}</code>
                      </Text>
                    </div>
                    <div style={{ flex: 1 }}>
                      <TextField
                        label={`Example for ${key}`}
                        labelHidden
                        autoComplete="off"
                        value={newValues[key] ?? sampleValueFor(key)}
                        onChange={(v) => setNewValues((cur) => ({ ...cur, [key]: v }))}
                      />
                    </div>
                  </InlineStack>
                ))}
              </BlockStack>
            ) : null}
          </BlockStack>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
