import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  ActionList,
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  ChoiceList,
  Divider,
  InlineStack,
  Page,
  Popover,
  Select,
  Text,
  TextField,
} from "@shopify/polaris";
import { useState } from "react";

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { AutomationStatus } from "../components/StatusBadge";
import { useAppToast } from "../hooks/useAppToast";

type Automation = {
  id: string;
  name: string;
  status: "active" | "paused" | "draft";
  sends?: number;
  lastSent?: string;
  extra?: string;
  editable?: boolean;
};

type Section = {
  key: string;
  title: string;
  description: string;
  items: Automation[];
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    sections: [
      {
        key: "transactional",
        title: "Transactional",
        description: "Fires from Shopify events. Delivered instantly, no consent needed.",
        items: [
          {
            id: "order_confirmation",
            name: "Order confirmations",
            status: "active",
            sends: 2456,
            lastSent: "2 minutes ago",
          },
          {
            id: "shipping_update",
            name: "Shipping updates",
            status: "active",
            sends: 1234,
            lastSent: "45 minutes ago",
          },
        ],
      },
      {
        key: "recovery",
        title: "Recovery",
        description: "Win back sales that would otherwise leak.",
        items: [
          {
            id: "abandoned_cart",
            name: "Abandoned cart recovery",
            status: "active",
            sends: 456,
            extra: "$12,345 recovered revenue",
          },
          {
            id: "back_in_stock",
            name: "Back-in-stock alerts",
            status: "paused",
            sends: 78,
            extra: "234 subscribers",
          },
        ],
      },
      {
        key: "custom",
        title: "Custom",
        description: "Your own sequences, triggered by tags or manual send.",
        items: [
          {
            id: "vip_welcome",
            name: "VIP welcome message",
            status: "paused",
            sends: 12,
            extra: "Created 3 days ago",
            editable: true,
          },
        ],
      },
    ] as Section[],
  };
};

export default function AutomationsRoute() {
  const { sections } = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newTrigger, setNewTrigger] = useState("cart_abandoned");

  const create = () => {
    if (!newName.trim()) {
      toast.error("Give your automation a name first.");
      return;
    }
    toast.success(`Draft "${newName}" created. Opening the builder…`);
    setShowNew(false);
    setNewName("");
  };

  return (
    <Page
      title="Automations"
      subtitle="Every sequence that Herald sends on your behalf."
      backAction={{ content: "Dashboard", url: "/app" }}
      primaryAction={{
        content: showNew ? "Cancel" : "Create automation",
        onAction: () => setShowNew((v) => !v),
      }}
    >
      <BlockStack gap="500">
        {/* Transactional + Recovery share one card to save vertical space;
            Custom (and anything after) stays in its own card. */}
        {(() => {
          const grouped = sections.filter(
            (s) => s.key === "transactional" || s.key === "recovery",
          );
          const rest = sections.filter(
            (s) => s.key !== "transactional" && s.key !== "recovery",
          );
          return (
            <>
              {grouped.length ? (
                <Card>
                  <BlockStack gap="500">
                    {grouped.map((section, i) => (
                      <BlockStack key={section.key} gap="400">
                        {i > 0 ? <Divider /> : null}
                        <SectionHeading
                          title={section.title}
                          subtitle={section.description}
                        />
                        <BlockStack gap="300">
                          {section.items.map((a) => (
                            <AutomationRow key={a.id} automation={a} />
                          ))}
                        </BlockStack>
                      </BlockStack>
                    ))}
                  </BlockStack>
                </Card>
              ) : null}

              {rest.map((section) => (
                <Card key={section.key}>
                  <BlockStack gap="400">
                    <SectionHeading
                      title={section.title}
                      subtitle={section.description}
                    />
                    <BlockStack gap="300">
                      {section.items.map((a) => (
                        <AutomationRow key={a.id} automation={a} />
                      ))}
                    </BlockStack>
                  </BlockStack>
                </Card>
              ))}
            </>
          );
        })()}

        {showNew ? (
          <Card>
            <BlockStack gap="400">
              <SectionHeading
                title="Create a new automation"
                subtitle="Draft it now — you can activate later."
              />
              <TextField
                label="Name"
                autoComplete="off"
                value={newName}
                onChange={setNewName}
                placeholder="e.g. Post-purchase review request"
              />
              <Select
                label="Trigger"
                value={newTrigger}
                onChange={setNewTrigger}
                options={[
                  { label: "Cart abandoned", value: "cart_abandoned" },
                  { label: "Order placed", value: "order_placed" },
                  { label: "Order fulfilled", value: "order_fulfilled" },
                  { label: "Order delivered", value: "order_delivered" },
                  { label: "Customer tagged", value: "customer_tagged" },
                ]}
              />
              <ChoiceList
                title="Optional"
                titleHidden
                choices={[
                  { label: "Start it paused so I can review the draft first", value: "paused" },
                ]}
                selected={["paused"]}
                onChange={() => undefined}
              />
              <InlineStack align="end" gap="200">
                <Button onClick={() => setShowNew(false)}>Cancel</Button>
                <Button variant="primary" onClick={create} url="/app/automations/builder">
                  Create draft
                </Button>
              </InlineStack>
            </BlockStack>
          </Card>
        ) : null}
      </BlockStack>
    </Page>
  );
}

function AutomationRow({ automation }: { automation: Automation }) {
  const toast = useAppToast();
  const [menuOpen, setMenuOpen] = useState(false);

  const pauseOrActivate = () => {
    toast.success(
      automation.status === "active"
        ? `${automation.name} paused.`
        : `${automation.name} activated.`,
    );
  };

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
              {automation.name}
            </Text>
            <AutomationStatus status={automation.status} />
          </InlineStack>
          <Text as="span" tone="subdued" variant="bodySm">
            {typeof automation.sends === "number" ? `${automation.sends.toLocaleString()} sent` : ""}
            {automation.lastSent ? ` · Last sent ${automation.lastSent}` : ""}
            {automation.extra ? ` · ${automation.extra}` : ""}
          </Text>
        </BlockStack>
        <InlineStack gap="150">
          <Button url="/app/automations/builder">Edit</Button>
          <Button
            onClick={() =>
              toast.success(`Test send queued for ${automation.name}.`)
            }
          >
            Test
          </Button>
          <Button onClick={pauseOrActivate}>
            {automation.status === "active" ? "Pause" : "Activate"}
          </Button>
          <Popover
            active={menuOpen}
            onClose={() => setMenuOpen(false)}
            activator={
              <Button
                variant="tertiary"
                onClick={() => setMenuOpen((o) => !o)}
                accessibilityLabel="More actions"
              >
                ⋯
              </Button>
            }
          >
            <ActionList
              items={[
                {
                  content: "Performance",
                  onAction: () => {
                    setMenuOpen(false);
                    toast.success(`Opening analytics for ${automation.name}.`);
                  },
                },
                {
                  content: "Duplicate",
                  onAction: () => {
                    setMenuOpen(false);
                    toast.success(`Duplicated as "${automation.name} (copy)".`);
                  },
                },
                {
                  content: "Delete",
                  destructive: true,
                  disabled: !automation.editable,
                  onAction: () => {
                    setMenuOpen(false);
                    toast.success(`${automation.name} deleted.`);
                  },
                },
              ]}
            />
          </Popover>
        </InlineStack>
      </InlineStack>
    </Box>
  );
}
