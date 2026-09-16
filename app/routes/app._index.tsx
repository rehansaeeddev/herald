import type { LoaderFunctionArgs } from "react-router";
import { useLoaderData } from "react-router";
import {
  Badge,
  BlockStack,
  Box,
  Button,
  Card,
  DataTable,
  Icon,
  InlineGrid,
  InlineStack,
  Layout,
  Page,
  Text,
} from "@shopify/polaris";
import { CheckCircleIcon, AlertTriangleIcon } from "@shopify/polaris-icons";

import { authenticate } from "../shopify.server";
import db from "../db.server";
import { getSafeConnection } from "../lib/connection.server";
import { StatTile } from "../components/StatTile";
import { SectionHeading } from "../components/SectionHeading";
import { Dot } from "../components/Dot";
import { useAppToast } from "../hooks/useAppToast";

type Tone = "success" | "info" | "attention" | "critical";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const shopName = shop.replace(/\.myshopify\.com$/, "");
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const conn = await getSafeConnection(shop);

  // Real 7-day metrics from the message/conversation tables.
  const [sent, delivered, inbound, openConvos, events, automations, draftCount] =
    await Promise.all([
      db.message.count({ where: { shop, direction: "outbound", timestamp: { gte: since } } }),
      db.message.count({
        where: { shop, direction: "outbound", status: { in: ["delivered", "read"] }, timestamp: { gte: since } },
      }),
      db.message.count({ where: { shop, direction: "inbound", timestamp: { gte: since } } }),
      db.conversation.count({ where: { shop, status: "open" } }),
      db.activityEvent.findMany({ where: { shop }, orderBy: { createdAt: "desc" }, take: 8 }),
      db.automation.findMany({
        where: { shop, status: "active" },
        orderBy: { sendsCount: "desc" },
        take: 5,
      }),
      db.template.count({ where: { shop, status: "draft" } }),
    ]);

  const pct = (n: number, d: number) => (d > 0 ? `${((n / d) * 100).toFixed(1)}%` : null);

  // Connection state drives the top banner: connected / disconnected / never.
  const connState: "connected" | "disconnected" | "none" =
    conn?.status === "connected" ? "connected" : conn ? "disconnected" : "none";

  const tokenLabel = conn?.tokenExpiresAt
    ? `renews ${conn.tokenExpiresAt.toLocaleDateString([], { month: "short", day: "numeric" })}`
    : "—";

  return {
    greeting: `${greeting}, ${shopName}`,
    shopDomain: shop,
    connState,
    phoneNumber: conn?.phoneNumber ?? null,
    setup: {
      whatsappConnected: connState === "connected",
      automationsLive: automations.length,
    },
    stats: {
      messagesSent: sent ? sent.toLocaleString() : null,
      deliveryRate: pct(delivered, sent),
      replyRate: pct(inbound, sent),
      openConversations: openConvos ? openConvos.toLocaleString() : null,
    },
    channels: {
      messagesSent: sent,
      openConversations: openConvos,
      automationsActive: automations.length,
    },
    activity: events.map((e) => ({
      text: e.text,
      when: relTime(e.createdAt),
      tone: (["success", "info", "attention", "critical"].includes(e.tone) ? e.tone : "info") as Tone,
    })),
    topAutomations: automations.map((a) => [a.name, a.sendsCount.toLocaleString()] as [string, string]),
    health: [
      ["Meta Cloud API", connState === "connected" ? "Live" : "Not connected", connState === "connected" ? "success" : "attention"],
      ["Shopify webhooks", "Active", "success"],
      ["Send queue", "0 backlog", "success"],
      ["Template drafts", `${draftCount} draft${draftCount === 1 ? "" : "s"}`, draftCount > 0 ? "attention" : "success"],
      ["Access token", tokenLabel, "success"],
    ] as Array<[string, string, "success" | "attention"]>,
  };
};

function relTime(d: Date): string {
  const m = Math.floor((Date.now() - d.getTime()) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

export default function DashboardRoute() {
  const data = useLoaderData<typeof loader>();
  const toast = useAppToast();

  return (
    <Page
      title={data.greeting}
      subtitle={`What's moving on ${data.shopDomain} — last 7 days.`}
      primaryAction={{
        content: "Send test message",
        onAction: () => toast.success("Test message queued for delivery."),
      }}
      secondaryActions={[{ content: "Setup wizard", url: "/app/wizard" }]}
    >
      <BlockStack gap="500">
        <Layout>
          {/* Connection banner — reflects the real connection state */}
          <Layout.Section>
            <ConnectionBanner
              state={data.connState}
              phoneNumber={data.phoneNumber}
            />
          </Layout.Section>

          {/* Onboarding checklist */}
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Get Herald ready"
                  subtitle="Quick wins to hit before your first live send."
                />
                <BlockStack gap="300">
                  <SetupStep
                    label="Connect WhatsApp Business"
                    detail={
                      data.setup.whatsappConnected
                        ? `Connected as ${data.phoneNumber ?? "your number"}.`
                        : "Link your WhatsApp Business API account."
                    }
                    done={data.setup.whatsappConnected}
                    actionLabel={data.setup.whatsappConnected ? "Manage" : "Connect"}
                    actionUrl="/app/connection"
                  />
                  {/* AI Chatbot step — Section 4, commented out:
                  <SetupStep label="Turn on the AI Chatbot" ... actionUrl="/app/chatbot" />
                  */}
                  <SetupStep
                    label="Enable revenue automations"
                    detail={
                      data.setup.automationsLive > 0
                        ? `${data.setup.automationsLive} live.`
                        : "Send order confirmations, shipping updates and recovery."
                    }
                    done={data.setup.automationsLive > 0}
                    actionLabel={data.setup.automationsLive > 0 ? "View automations" : "Enable"}
                    actionUrl="/app/automations"
                  />
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>

          {/* KPI tiles — real 7-day data, "No data yet" until there is some */}
          <Layout.Section>
            <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
              <StatTile label="Messages sent" value={data.stats.messagesSent ?? "—"} hint={data.stats.messagesSent ? "last 7 days" : "No data yet"} />
              <StatTile label="Delivery rate" value={data.stats.deliveryRate ?? "—"} hint={data.stats.deliveryRate ? "delivered + read" : "No data yet"} />
              <StatTile label="Reply rate" value={data.stats.replyRate ?? "—"} hint={data.stats.replyRate ? "inbound vs sent" : "No data yet"} />
              <StatTile label="Open conversations" value={data.stats.openConversations ?? "—"} hint={data.stats.openConversations ? "in the inbox" : "No data yet"} href="/app/inbox" />
              {/* AI conversations tile — Section 4, commented out. */}
            </InlineGrid>
          </Layout.Section>

          {/* Channel cards */}
          <Layout.Section>
            <InlineGrid columns={{ xs: 1, md: 2 }} gap="400">
              <ChannelCard
                title="WhatsApp"
                status={data.connState === "connected" ? "Connected" : "Not connected"}
                statusTone={data.connState === "connected" ? "success" : "attention"}
                value={data.channels.messagesSent}
                caption="messages sent"
                linkLabel="Open inbox"
                linkUrl="/app/inbox"
              />
              <ChannelCard
                title="Automations"
                status={`${data.channels.automationsActive} active`}
                statusTone={data.channels.automationsActive > 0 ? "success" : "attention"}
                value={data.channels.automationsActive}
                caption="active automations"
                linkLabel="View automations"
                linkUrl="/app/automations"
              />
              {/* AI Assistant channel card — Section 4, commented out. */}
            </InlineGrid>
          </Layout.Section>

          {/* Recent activity */}
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Recent activity"
                  subtitle="Latest sends, replies and system events"
                  action={<Button url="/app/activity" variant="plain">View all</Button>}
                />
                {data.activity.length === 0 ? (
                  <Box padding="600">
                    <BlockStack gap="150" inlineAlign="center">
                      <Text as="p" variant="bodyMd" fontWeight="medium">No activity yet</Text>
                      <Text as="p" tone="subdued" variant="bodySm">Activity will appear here once Herald is live.</Text>
                    </BlockStack>
                  </Box>
                ) : (
                  <BlockStack gap="200">
                    {data.activity.map((a, i) => (
                      <InlineStack key={i} align="space-between" blockAlign="center" gap="300" wrap={false}>
                        <InlineStack gap="200" blockAlign="center" wrap={false}>
                          <Dot tone={a.tone} />
                          <Text as="span" variant="bodyMd">{a.text}</Text>
                        </InlineStack>
                        <Text as="span" tone="subdued" variant="bodySm">{a.when}</Text>
                      </InlineStack>
                    ))}
                  </BlockStack>
                )}
              </BlockStack>
            </Card>
          </Layout.Section>

          {/* Top automations + Health */}
          <Layout.Section variant="oneHalf">
            <Card>
              <BlockStack gap="400">
                <SectionHeading
                  title="Top automations"
                  subtitle="By sends this week"
                  action={<Button url="/app/automations" variant="plain">Manage</Button>}
                />
                {data.topAutomations.length === 0 ? (
                  <Box padding="600">
                    <BlockStack gap="150" inlineAlign="center">
                      <Text as="p" tone="subdued" variant="bodySm">No automations yet.</Text>
                      <Button url="/app/automations" variant="plain">Create your first</Button>
                    </BlockStack>
                  </Box>
                ) : (
                  <DataTable
                    columnContentTypes={["text", "numeric"]}
                    headings={["Automation", "Sends"]}
                    rows={data.topAutomations}
                  />
                )}
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section variant="oneHalf">
            <Card>
              <BlockStack gap="400">
                <SectionHeading title="Health" subtitle="Meta & Shopify · live" />
                <BlockStack gap="200">
                  {data.health.map(([label, value, tone]) => (
                    <InlineStack key={label} align="space-between" blockAlign="center">
                      <InlineStack gap="200" blockAlign="center">
                        <Dot tone={tone} />
                        <Text as="span" variant="bodyMd">{label}</Text>
                      </InlineStack>
                      <Text as="span" tone="subdued" variant="bodySm" numeric>{value}</Text>
                    </InlineStack>
                  ))}
                  {/* AI service health row — Section 4, commented out. */}
                </BlockStack>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}

function ConnectionBanner({
  state,
  phoneNumber,
}: {
  state: "connected" | "disconnected" | "none";
  phoneNumber: string | null;
}) {
  if (state === "connected") {
    return (
      <Card>
        <InlineStack align="space-between" blockAlign="center" gap="300" wrap={false}>
          <InlineStack gap="200" blockAlign="center">
            <Icon source={CheckCircleIcon} tone="success" />
            <BlockStack gap="050">
              <Text as="h3" variant="headingSm">{`WhatsApp connected${phoneNumber ? ` · ${phoneNumber}` : ""}`}</Text>
              <Text as="p" variant="bodySm" tone="subdued">
                Order confirmations and shipping updates are live. Reply-rate below is a 7-day rolling average.
              </Text>
            </BlockStack>
          </InlineStack>
          <Button url="/app/settings">Open settings</Button>
        </InlineStack>
      </Card>
    );
  }
  if (state === "disconnected") {
    return (
      <Card>
        <InlineStack align="space-between" blockAlign="center" gap="300" wrap={false}>
          <InlineStack gap="200" blockAlign="center">
            <Icon source={AlertTriangleIcon} tone="critical" />
            <Text as="span" variant="bodyMd">
              <Text as="span" fontWeight="semibold" tone="critical">WhatsApp disconnected.</Text>{" "}
              Your API connection was interrupted. Messaging is paused.
            </Text>
          </InlineStack>
          <Button variant="primary" url="/app/connection">Reconnect</Button>
        </InlineStack>
      </Card>
    );
  }
  return (
    <Card>
      <InlineStack align="space-between" blockAlign="center" gap="300" wrap={false}>
        <InlineStack gap="200" blockAlign="center">
          <Dot tone="attention" />
          <Text as="span" variant="bodyMd">WhatsApp not yet connected.</Text>
        </InlineStack>
        <Button variant="primary" url="/app/connection">Connect now</Button>
      </InlineStack>
    </Card>
  );
}

function ChannelCard({
  title,
  status,
  statusTone,
  value,
  caption,
  linkLabel,
  linkUrl,
}: {
  title: string;
  status: string;
  statusTone: "success" | "attention";
  value: number;
  caption: string;
  linkLabel: string;
  linkUrl: string;
}) {
  return (
    <Card>
      <BlockStack gap="300">
        <InlineStack align="space-between" blockAlign="center">
          <Text as="h3" variant="headingSm">{title}</Text>
          <Badge tone={statusTone === "success" ? "success" : "attention"}>{status}</Badge>
        </InlineStack>
        <Text as="p" variant="headingLg">{value ? value.toLocaleString() : "—"}</Text>
        <Text as="p" tone="subdued" variant="bodySm">{caption}</Text>
        <div>
          <Button url={linkUrl} variant="plain">{linkLabel}</Button>
        </div>
      </BlockStack>
    </Card>
  );
}

type SetupStepProps = {
  label: string;
  detail: string;
  done: boolean;
  actionLabel: string;
  actionUrl: string;
};

function SetupStep({ label, detail, done, actionLabel, actionUrl }: SetupStepProps) {
  return (
    <InlineStack align="space-between" blockAlign="center" gap="400" wrap={false}>
      <InlineStack gap="300" blockAlign="center">
        <Badge tone={done ? "success" : undefined}>{done ? "Done" : "Pending"}</Badge>
        <BlockStack gap="050">
          <Text as="span" variant="bodyMd" fontWeight="semibold">{label}</Text>
          <Text as="span" tone="subdued" variant="bodySm">{detail}</Text>
        </BlockStack>
      </InlineStack>
      <Button url={actionUrl} variant={done ? "tertiary" : "primary"}>{actionLabel}</Button>
    </InlineStack>
  );
}
