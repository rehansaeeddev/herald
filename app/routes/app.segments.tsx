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
  Modal,
  Page,
  Text,
  TextField,
} from "@shopify/polaris";
import { useEffect, useState } from "react";

import { authenticate } from "../shopify.server";
import { useAppToast } from "../hooks/useAppToast";
import {
  createSegment,
  deleteSegment,
  listSegments,
  type SegmentCriteria,
} from "../lib/segments.server";

const EMPTY_ILLUSTRATION = "/empty-state.svg";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const segments = await listSegments(session.shop);
  return { segments };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const form = await request.formData();
  const intent = String(form.get("intent"));

  if (intent === "create") {
    const name = String(form.get("name") ?? "").trim();
    if (!name) return { ok: false, error: "Name your segment." };
    const criteria: SegmentCriteria = {};
    const minOrders = Number(form.get("minOrders") ?? 0);
    const minSpend = Number(form.get("minSpend") ?? 0);
    const tag = String(form.get("tag") ?? "").trim();
    if (minOrders > 0) criteria.minOrders = minOrders;
    if (minSpend > 0) criteria.minSpendCents = Math.round(minSpend * 100);
    if (tag) criteria.tag = tag;
    await createSegment(shop, { name, criteria });
    return { ok: true, created: true };
  }

  if (intent === "delete") {
    const id = String(form.get("id") ?? "");
    if (id) await deleteSegment(shop, id);
    return { ok: true, deleted: true };
  }

  return { ok: false, error: "Unknown action." };
};

export default function SegmentsRoute() {
  const { segments } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const [createOpen, setCreateOpen] = useState(false);
  const deleteFetcher = useFetcher();

  return (
    <Page
      fullWidth
      title="Segments"
      subtitle="Reusable, opted-in contact groups to target campaigns."
      primaryAction={{ content: "Create segment", onAction: () => setCreateOpen(true) }}
    >
      <Card padding="0">
        {segments.length === 0 ? (
          <Box padding="800">
            <EmptyState
              heading="No segments yet"
              image={EMPTY_ILLUSTRATION}
              action={{ content: "Create segment", onAction: () => setCreateOpen(true) }}
            >
              <p>
                Group opted-in customers by orders, spend or tags, then broadcast to
                just that group from Campaigns.
              </p>
            </EmptyState>
          </Box>
        ) : (
          <IndexTable
            resourceName={{ singular: "segment", plural: "segments" }}
            itemCount={segments.length}
            selectable={false}
            headings={[
              { title: "Segment" },
              { title: "Criteria" },
              { title: "Members", alignment: "end" },
              { title: "" },
            ]}
          >
            {segments.map((s, i) => (
              <IndexTable.Row id={s.id} key={s.id} position={i}>
                <IndexTable.Cell>
                  <Text as="span" variant="bodyMd" fontWeight="semibold">{s.name}</Text>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  <Badge>{s.criteriaLabel}</Badge>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  <Text as="span" variant="bodyMd" alignment="end" numeric>
                    {s.count.toLocaleString()}
                  </Text>
                </IndexTable.Cell>
                <IndexTable.Cell>
                  <div onClick={(e) => e.stopPropagation()} role="presentation">
                    <Button
                      size="slim"
                      tone="critical"
                      variant="tertiary"
                      loading={deleteFetcher.state !== "idle"}
                      onClick={() =>
                        deleteFetcher.submit({ intent: "delete", id: s.id }, { method: "POST" })
                      }
                    >
                      Delete
                    </Button>
                  </div>
                </IndexTable.Cell>
              </IndexTable.Row>
            ))}
          </IndexTable>
        )}
      </Card>

      <CreateSegmentModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          toast.success("Segment created.");
        }}
      />
    </Page>
  );
}

function CreateSegmentModal({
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
  const [minOrders, setMinOrders] = useState("");
  const [minSpend, setMinSpend] = useState("");
  const [tag, setTag] = useState("");

  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data) {
      if (fetcher.data.created) {
        setName("");
        setMinOrders("");
        setMinSpend("");
        setTag("");
        onCreated();
      } else if (!fetcher.data.ok) {
        toast.error(fetcher.data.error ?? "Couldn’t create segment.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create segment"
      primaryAction={{
        content: "Create",
        loading: fetcher.state !== "idle",
        onAction: () =>
          fetcher.submit(
            { intent: "create", name, minOrders, minSpend, tag },
            { method: "POST" },
          ),
      }}
      secondaryActions={[{ content: "Cancel", onAction: onClose }]}
    >
      <Modal.Section>
        <BlockStack gap="300">
          <Text as="p" tone="subdued" variant="bodyMd">
            Every segment is opted-in only. Add any of these filters to narrow it —
            leave them blank for “all opted-in.”
          </Text>
          <TextField
            label="Name"
            autoComplete="off"
            value={name}
            onChange={setName}
            placeholder="e.g. VIP buyers"
          />
          <TextField
            label="Minimum orders"
            type="number"
            autoComplete="off"
            value={minOrders}
            onChange={setMinOrders}
            placeholder="e.g. 3"
          />
          <TextField
            label="Minimum lifetime spend ($)"
            type="number"
            autoComplete="off"
            value={minSpend}
            onChange={setMinSpend}
            placeholder="e.g. 200"
          />
          <TextField
            label="Has tag"
            autoComplete="off"
            value={tag}
            onChange={setTag}
            placeholder="e.g. vip"
          />
        </BlockStack>
      </Modal.Section>
    </Modal>
  );
}
