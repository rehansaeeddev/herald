import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  ChoiceList,
  InlineStack,
  Layout,
  Page,
  Select,
  Tag,
  Text,
  TextField,
} from "@shopify/polaris";
import { useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { useAppToast } from "../hooks/useAppToast";

type Segment = {
  id: string;
  name: string;
  count: number;
  criteria: string[];
  system?: boolean;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    segments: [
      { id: "all", name: "All opted-in customers", count: 4128, criteria: ["opt_in = true"], system: true },
      { id: "vip", name: "VIP customers", count: 214, criteria: ["tag = VIP"] },
      { id: "repeat", name: "Repeat buyers (3+)", count: 512, criteria: ["orders >= 3"] },
      { id: "first_time", name: "First-time buyers", count: 1204, criteria: ["orders = 1"] },
      { id: "abandoned", name: "Abandoned cart last 7d", count: 88, criteria: ["cart_abandoned_at within 7d"] },
      { id: "high_value", name: "High-value carts", count: 62, criteria: ["cart_value_gt_50 = true"] },
    ] as Segment[],
  };
};

export default function SegmentsRoute() {
  const { segments } = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState("");
  const [conditions, setConditions] = useState<string[]>(["cart_value_gt_50"]);
  const [conditionType, setConditionType] = useState("cart_value_gt_50");

  return (
    <Page
      title="Segments"
      subtitle="Reusable groups of contacts — target them from Campaigns or Automations."
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: showNew ? "Cancel" : "New segment",
        onAction: () => setShowNew((v) => !v),
      }}
    >
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading title="Your segments" />
                <BlockStack gap="200">
                  {segments.map((s) => (
                    <SegmentRow key={s.id} segment={s} />
                  ))}
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>

        {showNew ? (
          <Card>
            <BlockStack gap="400">
              <SectionHeading title="Build a segment" subtitle="Herald recalculates who matches every 5 minutes." />
              <TextField
                label="Segment name"
                autoComplete="off"
                value={name}
                onChange={setName}
                placeholder="e.g. Recently browsed shoes"
              />
              <BlockStack gap="150">
                <Text as="span" variant="bodyMd" fontWeight="semibold">
                  Conditions
                </Text>
                <InlineStack gap="150" wrap>
                  {conditions.map((c) => (
                    <Tag key={c} onRemove={() => setConditions((cs) => cs.filter((x) => x !== c))}>
                      {conditionLabel(c)}
                    </Tag>
                  ))}
                </InlineStack>
                <InlineStack gap="200" wrap>
                  <div style={{ minWidth: 280 }}>
                    <Select
                      label="Add condition"
                      value={conditionType}
                      onChange={setConditionType}
                      options={[
                        { label: "Cart value > $50", value: "cart_value_gt_50" },
                        { label: "Orders ≥ 3", value: "orders_gte_3" },
                        { label: "Tag = VIP", value: "tag_vip" },
                        { label: "Last order within 30 days", value: "last_order_30d" },
                        { label: "Never opened WhatsApp reply", value: "never_replied" },
                      ]}
                    />
                  </div>
                  <Button
                    onClick={() => {
                      setConditions((cs) =>
                        cs.includes(conditionType) ? cs : [...cs, conditionType],
                      );
                      toast.success("Condition added.");
                    }}
                  >
                    Add
                  </Button>
                </InlineStack>
              </BlockStack>
              <InlineStack align="end" gap="200">
                <Button onClick={() => setShowNew(false)}>Cancel</Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    if (!name.trim()) {
                      toast.error("Give the segment a name.");
                      return;
                    }
                    toast.success(`Segment "${name}" saved · calculating audience…`);
                    setShowNew(false);
                    setName("");
                  }}
                >
                  Save segment
                </Button>
              </InlineStack>
            </BlockStack>
          </Card>
        ) : null}
      </BlockStack>
    </Page>
  );
}

function SegmentRow({ segment }: { segment: Segment }) {
  const toast = useAppToast();
  return (
    <Box
      background="bg-surface"
      borderColor="border"
      borderWidth="025"
      borderRadius="300"
      padding="400"
    >
      <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
        <BlockStack gap="100">
          <InlineStack gap="200" blockAlign="center">
            <Text as="span" variant="bodyMd" fontWeight="semibold">
              {segment.name}
            </Text>
            {segment.system ? <Badge>System</Badge> : null}
          </InlineStack>
          <Text as="span" tone="subdued" variant="bodySm">
            {segment.count.toLocaleString()} contacts · {segment.criteria.join(" AND ")}
          </Text>
        </BlockStack>
        <InlineStack gap="150">
          <Button
            onClick={() =>
              toast.success(`Preview: ${segment.count.toLocaleString()} contacts match.`)
            }
          >
            Preview
          </Button>
          <Button url="/app/campaigns">Send campaign</Button>
          <Button
            disabled={segment.system}
            onClick={() => toast.success(`${segment.name} deleted.`)}
            tone="critical"
            variant="tertiary"
          >
            Delete
          </Button>
        </InlineStack>
      </InlineStack>
    </Box>
  );
}

function conditionLabel(c: string): string {
  switch (c) {
    case "cart_value_gt_50":
      return "Cart value > $50";
    case "orders_gte_3":
      return "Orders ≥ 3";
    case "tag_vip":
      return "Tag = VIP";
    case "last_order_30d":
      return "Last order within 30 days";
    case "never_replied":
      return "Never replied";
    default:
      return c;
  }
}
