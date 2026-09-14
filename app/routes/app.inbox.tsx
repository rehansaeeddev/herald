import type { LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  ActionList,
  Avatar,
  Badge,
  BlockStack,
  Box,
  Button,
  EmptyState,
  Icon,
  InlineStack,
  Page,
  Popover,
  Text,
  TextField,
} from "@shopify/polaris";
import { SearchIcon, SendIcon, ExternalIcon } from "@shopify/polaris-icons";
import type { CSSProperties } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

// Styled pane that fills the fixed-height inbox and scrolls internally — the
// WhatsApp two-column shell (list scrolls left, messages scroll middle, header
// and composer pinned).
const PANE_STYLE: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  height: "100%",
  width: "100%",
  minHeight: 0,
  background: "var(--p-color-bg-surface)",
  border: "1px solid var(--p-color-border)",
  borderRadius: 12,
  overflow: "hidden",
};

const SCROLL_STYLE: CSSProperties = { flex: 1, overflowY: "auto", minHeight: 0 };

import { authenticate } from "../shopify.server";
import { SectionHeading } from "../components/SectionHeading";
import { Dot } from "../components/Dot";
import { useAppToast } from "../hooks/useAppToast";

type Filter = "all" | "unread" | "mine";

type Message = {
  id: string;
  from: "customer" | "business" | "bot";
  text: string;
  time: string;
  template?: boolean;
};

type Conversation = {
  id: string;
  name: string;
  phone: string;
  ordersCount: number;
  lastOrder: string;
  snippet: string;
  when: string;
  unread: boolean;
  assignedToMe: boolean;
  tags: string[];
  messages: Message[];
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return {
    conversations: buildFixture(),
  };
};

export default function InboxRoute() {
  const { conversations } = useLoaderData<typeof loader>();
  const toast = useAppToast();

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string>(conversations[0]?.id ?? "");
  const [threadDrafts, setThreadDrafts] = useState<Record<string, string>>({});
  const [assignOpen, setAssignOpen] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === "unread" && !c.unread) return false;
      if (filter === "mine" && !c.assignedToMe) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.snippet.toLowerCase().includes(q)
      );
    });
  }, [conversations, filter, query]);

  const active = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? conversations[0],
    [conversations, activeId],
  );

  const [localMessages, setLocalMessages] = useState<Record<string, Message[]>>({});

  const threadMessages = useMemo(() => {
    if (!active) return [];
    return [...(active.messages ?? []), ...(localMessages[active.id] ?? [])];
  }, [active, localMessages]);

  const draft = active ? threadDrafts[active.id] ?? "" : "";

  const sendReply = () => {
    if (!active) return;
    if (!draft.trim()) {
      toast.error("Type a reply first.");
      return;
    }
    const message: Message = {
      id: `local-${Date.now()}`,
      from: "business",
      text: draft.trim(),
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    setLocalMessages((m) => ({ ...m, [active.id]: [...(m[active.id] ?? []), message] }));
    setThreadDrafts((d) => ({ ...d, [active.id]: "" }));
    toast.success(`Reply sent to ${active.name}.`);
  };

  const unreadCount = conversations.filter((c) => c.unread).length;
  const mineCount = conversations.filter((c) => c.assignedToMe).length;

  // Keep the message list pinned to the newest message when the thread changes
  // or a reply is sent.
  const messagesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = messagesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [threadMessages, activeId]);

  return (
    <Page
      title="Inbox"
      subtitle="Every reply your customers send lands here. Free-form replies allowed inside the 24-hour service window."
      primaryAction={{
        content: "New conversation",
        onAction: () => toast.success("Open the Contacts page to start a new thread."),
      }}
      secondaryActions={[
        {
          content: "Mark all as read",
          onAction: () => toast.success("All conversations marked as read."),
        },
        { content: "Filters", onAction: () => toast.success("Advanced filters coming in Phase 2.") },
      ]}
    >
      <div
        style={{
          display: "flex",
          gap: 16,
          height: "calc(100dvh - 190px)",
          minHeight: 480,
        }}
      >
        {/* LEFT PANE — conversation list: fixed width, own scroll */}
        <div style={{ flex: "0 0 340px", maxWidth: 340, minWidth: 0, display: "flex" }}>
          <div style={PANE_STYLE}>
            <Box padding="400" borderBlockEndWidth="025" borderColor="border">
              <BlockStack gap="300">
                <TextField
                  label="Search"
                  labelHidden
                  autoComplete="off"
                  value={query}
                  onChange={setQuery}
                  placeholder="Search by name, number or message"
                  prefix={<Icon source={SearchIcon} tone="subdued" />}
                  clearButton
                  onClearButtonClick={() => setQuery("")}
                />
                <InlineStack gap="150" wrap={false} align="start">
                  <FilterChip
                    label={`All · ${conversations.length}`}
                    active={filter === "all"}
                    onClick={() => setFilter("all")}
                  />
                  <FilterChip
                    label={`Unread · ${unreadCount}`}
                    active={filter === "unread"}
                    onClick={() => setFilter("unread")}
                  />
                  <FilterChip
                    label={`Mine · ${mineCount}`}
                    active={filter === "mine"}
                    onClick={() => setFilter("mine")}
                  />
                </InlineStack>
              </BlockStack>
            </Box>

            <div style={SCROLL_STYLE}>
              {filtered.length === 0 ? (
                <Box padding="500">
                  <EmptyState
                    heading="Nothing to show"
                    action={{ content: "Clear filters", onAction: () => { setFilter("all"); setQuery(""); } }}
                    image=""
                  >
                    <p>Try clearing the filter or searching by phone number instead.</p>
                  </EmptyState>
                </Box>
              ) : (
                <BlockStack gap="0">
                  {filtered.map((c) => (
                    <ConversationRow
                      key={c.id}
                      conversation={c}
                      active={c.id === activeId}
                      onSelect={() => setActiveId(c.id)}
                    />
                  ))}
                </BlockStack>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT PANE — thread: header pinned, messages scroll, composer pinned */}
        <div style={{ flex: 1, minWidth: 0, display: "flex" }}>
          <div style={PANE_STYLE}>
            {active ? (
              <>
                {/* Pinned header */}
                <Box padding="400" borderBlockEndWidth="025" borderColor="border">
                  <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
                    <InlineStack gap="300" blockAlign="center">
                      <Avatar customer name={active.name} />
                      <BlockStack gap="050">
                        <Text as="span" variant="bodyMd" fontWeight="semibold">
                          {active.name}
                        </Text>
                        <Text as="span" tone="subdued" variant="bodySm">
                          {active.phone} · {active.ordersCount} orders · last order {active.lastOrder}
                        </Text>
                      </BlockStack>
                    </InlineStack>
                    <InlineStack gap="200">
                      <Popover
                        active={assignOpen}
                        onClose={() => setAssignOpen(false)}
                        activator={
                          <Button disclosure onClick={() => setAssignOpen((o) => !o)}>
                            Assign agent
                          </Button>
                        }
                      >
                        <ActionList
                          items={[
                            { content: "Numan", onAction: () => { setAssignOpen(false); toast.success("Assigned to Numan."); } },
                            { content: "Sana", onAction: () => { setAssignOpen(false); toast.success("Assigned to Sana."); } },
                            { content: "Chatbot (auto)", onAction: () => { setAssignOpen(false); toast.success("Handed back to chatbot."); } },
                            { content: "Unassign", destructive: true, onAction: () => { setAssignOpen(false); toast.success("Unassigned."); } },
                          ]}
                        />
                      </Popover>
                      <Popover
                        active={tagOpen}
                        onClose={() => setTagOpen(false)}
                        activator={
                          <Button onClick={() => setTagOpen((o) => !o)}>Add tag</Button>
                        }
                      >
                        <ActionList
                          items={[
                            { content: "VIP", onAction: () => { setTagOpen(false); toast.success("Tagged VIP."); } },
                            { content: "Support", onAction: () => { setTagOpen(false); toast.success("Tagged Support."); } },
                            { content: "Refund", onAction: () => { setTagOpen(false); toast.success("Tagged Refund."); } },
                          ]}
                        />
                      </Popover>
                      <Button
                        icon={ExternalIcon}
                        onClick={() =>
                          toast.success(`Opening ${active.name} in Shopify admin.`)
                        }
                      >
                        View in Shopify
                      </Button>
                    </InlineStack>
                  </InlineStack>
                  {active.tags.length ? (
                    <Box paddingBlockStart="300">
                      <InlineStack gap="150" wrap>
                        {active.tags.map((t) => (
                          <Badge key={t}>{t}</Badge>
                        ))}
                      </InlineStack>
                    </Box>
                  ) : null}
                </Box>

                {/* Scrollable messages */}
                <div ref={messagesRef} style={SCROLL_STYLE}>
                  <Box padding="500">
                    <BlockStack gap="300">
                      <InlineStack align="center">
                        <Badge>{`Today · ${new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}`}</Badge>
                      </InlineStack>
                      {threadMessages.map((m) => {
                        const outgoing = m.from === "business" || m.from === "bot";
                        return (
                          <InlineStack key={m.id} align={outgoing ? "end" : "start"}>
                            <Box
                              background={outgoing ? "bg-surface-secondary" : "bg-surface"}
                              borderColor="border"
                              borderWidth="025"
                              borderRadius="300"
                              padding="300"
                              maxWidth="72%"
                            >
                              <BlockStack gap="100">
                                <Text as="p" variant="bodyMd">
                                  {m.text}
                                </Text>
                                <InlineStack
                                  gap="150"
                                  blockAlign="center"
                                  align={outgoing ? "end" : "start"}
                                >
                                  {m.from === "bot" ? <Badge size="small">Bot</Badge> : null}
                                  {m.template ? (
                                    <Text as="span" tone="subdued" variant="bodySm">
                                      Template
                                    </Text>
                                  ) : null}
                                  <Text as="span" tone="subdued" variant="bodySm">
                                    {m.time}
                                  </Text>
                                </InlineStack>
                              </BlockStack>
                            </Box>
                          </InlineStack>
                        );
                      })}
                    </BlockStack>
                  </Box>
                </div>

                {/* Pinned composer */}
                <div style={{ borderTop: "1px solid var(--p-color-border)" }}>
                  <Box padding="400">
                    <BlockStack gap="300">
                      <Text as="span" tone="subdued" variant="bodySm">
                        <b>23h 12m</b> left in the customer-service window · free-form replies allowed.
                      </Text>
                      <TextField
                        label="Reply"
                        labelHidden
                        autoComplete="off"
                        value={draft}
                        onChange={(v) => setThreadDrafts((d) => ({ ...d, [active.id]: v }))}
                        placeholder="Type a reply…"
                        multiline={2}
                        connectedRight={
                          <Button variant="primary" icon={SendIcon} onClick={sendReply}>
                            Send
                          </Button>
                        }
                      />
                      <InlineStack gap="200">
                        <Button
                          variant="tertiary"
                          onClick={() => toast.success("Template picker opens next.")}
                        >
                          Insert template
                        </Button>
                        <Button
                          variant="tertiary"
                          onClick={() => toast.success("Attachment picker opens next.")}
                        >
                          Attach image
                        </Button>
                        <Button
                          variant="tertiary"
                          onClick={() =>
                            toast.success(
                              `Saved as a snippet for future replies to ${active.name}.`,
                            )
                          }
                        >
                          Save as snippet
                        </Button>
                      </InlineStack>
                    </BlockStack>
                  </Box>
                </div>
              </>
            ) : (
              <Box padding="500">
                <Text as="p" tone="subdued" variant="bodyMd">
                  Select a conversation to see the thread.
                </Text>
              </Box>
            )}
          </div>
        </div>
      </div>
    </Page>
  );
}

function ConversationRow({
  conversation,
  active,
  onSelect,
}: {
  conversation: Conversation;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      style={{
        all: "unset",
        cursor: "pointer",
        display: "block",
        padding: 12,
        background: active
          ? "var(--p-color-bg-surface-selected, var(--p-color-bg-surface))"
          : "var(--p-color-bg-surface)",
        borderBottom: "1px solid var(--p-color-border)",
      }}
    >
      <InlineStack gap="300" blockAlign="start" wrap={false} align="space-between">
        <InlineStack gap="300" blockAlign="start" wrap={false}>
          <Avatar customer name={conversation.name} size="sm" />
          <BlockStack gap="050" inlineAlign="start">
            <Text as="span" variant="bodyMd" fontWeight={conversation.unread ? "semibold" : "regular"}>
              {conversation.name}
            </Text>
            <Text as="span" tone="subdued" variant="bodySm" truncate>
              {conversation.snippet}
            </Text>
            {conversation.tags.length ? (
              <InlineStack gap="100" wrap>
                {conversation.tags.map((t) => (
                  <Badge key={t} size="small">{t}</Badge>
                ))}
              </InlineStack>
            ) : null}
          </BlockStack>
        </InlineStack>
        <BlockStack gap="150" inlineAlign="end">
          <Text as="span" tone="subdued" variant="bodySm">
            {conversation.when}
          </Text>
          {conversation.unread ? <Dot tone="info" /> : null}
        </BlockStack>
      </InlineStack>
    </button>
  );
}

function FilterChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <Button pressed={active} onClick={onClick} size="slim">
      {label}
    </Button>
  );
}

function buildFixture(): Conversation[] {
  return [
    {
      id: "ali",
      name: "Ali Ahmed",
      phone: "+92 300 1234456",
      ordersCount: 3,
      lastOrder: "ORD-1198",
      snippet: "Does this come in blue?",
      when: "2 min",
      unread: true,
      assignedToMe: true,
      tags: ["vip"],
      messages: [
        { id: "m1", from: "customer", text: "Does this come in blue?", time: "2:15 PM" },
        {
          id: "m2",
          from: "bot",
          text: "Yes! The Classic Tee comes in blue in S, M and L. Want me to send you a link?",
          time: "2:16 PM",
        },
        {
          id: "m3",
          from: "customer",
          text: "Perfect. What about sizing — does it run small?",
          time: "2:18 PM",
        },
      ],
    },
    {
      id: "sarah",
      name: "Sarah Khan",
      phone: "+92 321 9876543",
      ordersCount: 1,
      lastOrder: "ORD-1201",
      snippet: "Order arrived! Let me know how to…",
      when: "14 min",
      unread: true,
      assignedToMe: false,
      tags: [],
      messages: [
        { id: "m1", from: "customer", text: "Order arrived! Let me know how to leave a review.", time: "2:03 PM" },
      ],
    },
    {
      id: "hassan",
      name: "Hassan Malik",
      phone: "+92 333 4567891",
      ordersCount: 2,
      lastOrder: "ORD-1185",
      snippet: "Hi! Can I return this?",
      when: "1 hr",
      unread: false,
      assignedToMe: true,
      tags: ["support"],
      messages: [
        { id: "m1", from: "customer", text: "Hi! Can I return this?", time: "1:14 PM" },
        {
          id: "m2",
          from: "business",
          text: "Absolutely — returns are free within 14 days. I've emailed the return label to you.",
          time: "1:22 PM",
        },
      ],
    },
    {
      id: "fatima",
      name: "Fatima Noor",
      phone: "+92 305 2223344",
      ordersCount: 5,
      lastOrder: "ORD-1177",
      snippet: "Thanks, got the tracking link.",
      when: "3 hr",
      unread: false,
      assignedToMe: false,
      tags: ["vip"],
      messages: [
        { id: "m1", from: "customer", text: "Thanks, got the tracking link.", time: "11:04 AM" },
      ],
    },
    {
      id: "omar",
      name: "Omar Farooq",
      phone: "+92 311 8889990",
      ordersCount: 1,
      lastOrder: "ORD-1160",
      snippet: "Is the size guide accurate?",
      when: "5 hr",
      unread: false,
      assignedToMe: false,
      tags: [],
      messages: [
        { id: "m1", from: "customer", text: "Is the size guide accurate?", time: "9:30 AM" },
        {
          id: "m2",
          from: "bot",
          text: "It runs true to size — we recommend your usual size for a regular fit.",
          time: "9:31 AM",
        },
      ],
    },
  ];
}
