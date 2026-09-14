import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { useFetcher, useLoaderData, useNavigate, useRevalidator } from "@remix-run/react";
import {
  Avatar,
  Badge,
  BlockStack,
  Box,
  Button,
  Divider,
  EmptyState,
  Icon,
  InlineStack,
  Modal,
  Page,
  Spinner,
  Text,
  TextField,
} from "@shopify/polaris";
import { SearchIcon, SendIcon, ExternalIcon } from "@shopify/polaris-icons";
import type { CSSProperties } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import { authenticate } from "../shopify.server";
import { Dot } from "../components/Dot";
import { MessageTicks } from "../components/MessageTicks";
import { useAppToast } from "../hooks/useAppToast";
import {
  enrichContactFromShopify,
  getConversationRecipient,
  getConversationThread,
  listConversations,
  markConversationRead,
  recordOutbound,
  startConversation,
} from "../lib/conversation.server";
import { markMessageRead, sendTemplateMessage, sendTextMessage } from "../lib/whatsapp.server";

// Fixed-height WhatsApp shell: list scrolls left, messages scroll middle,
// header and composer pinned.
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

type Filter = "all" | "unread";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const conversations = await listConversations(session.shop);
  const url = new URL(request.url);
  const activeId = url.searchParams.get("c") ?? conversations[0]?.id ?? null;
  const active = activeId
    ? await getConversationThread(session.shop, activeId)
    : null;
  return { conversations, active };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");

  // Start a new thread with a Shopify customer: create the conversation, send an
  // opening template (the only thing that delivers with no open window).
  if (intent === "start") {
    const rawPhone = String(form.get("phone") ?? "");
    const waId = rawPhone.replace(/[^\d]/g, "");
    if (!waId) return { ok: false, error: "That customer has no valid phone number." };

    const conversationId = await startConversation(shop, {
      waId,
      name: String(form.get("name") ?? "") || null,
      phone: rawPhone || null,
      shopifyCustomerId: String(form.get("shopifyCustomerId") ?? "") || null,
      ordersCount: Number(form.get("ordersCount") ?? 0),
    });
    // Manual entries only have a number — try to match a Shopify customer.
    if (!form.get("shopifyCustomerId")) {
      await enrichContactFromShopify(shop, waId);
    }

    const template = String(form.get("template") ?? "hello_world");
    const result = await sendTemplateMessage(shop, { to: waId, template });
    await recordOutbound(shop, conversationId, {
      type: "template",
      templateName: template,
      waMessageId: result.ok ? result.messageId : null,
      status: result.ok ? "sent" : "failed",
    });
    return {
      ok: result.ok,
      conversationId,
      error: result.ok ? undefined : result.error,
    };
  }

  // Reply in an existing thread (free-form text — delivers inside the 24h window).
  if (intent === "reply") {
    const conversationId = String(form.get("conversationId") ?? "");
    const body = String(form.get("body") ?? "").trim();
    if (!conversationId || !body) return { ok: false, error: "Type a reply first." };

    const to = await getConversationRecipient(shop, conversationId);
    if (!to) return { ok: false, error: "Couldn't find the recipient." };

    const result = await sendTextMessage(shop, { to, body });
    await recordOutbound(shop, conversationId, {
      body,
      type: "text",
      waMessageId: result.ok ? result.messageId : null,
      status: result.ok ? "sent" : "failed",
    });
    return { ok: result.ok, error: result.ok ? undefined : result.error };
  }

  // Agent opened a thread → clear unread + send a read receipt (blue ticks).
  if (intent === "mark_read") {
    const conversationId = String(form.get("conversationId") ?? "");
    if (conversationId) {
      const lastInboundWamid = await markConversationRead(shop, conversationId);
      if (lastInboundWamid) await markMessageRead(shop, lastInboundWamid);
    }
    return { ok: true };
  }

  return { ok: false, error: "Unknown action." };
};

export default function InboxRoute() {
  const { conversations, active } = useLoaderData<typeof loader>();
  const toast = useAppToast();
  const navigate = useNavigate();

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [newOpen, setNewOpen] = useState(false);

  const replyFetcher = useFetcher<{ ok: boolean; error?: string }>();
  const replying = replyFetcher.state !== "idle";
  const markReadFetcher = useFetcher();
  const revalidator = useRevalidator();

  // Live updates: re-pull conversations + thread periodically so status ticks
  // flip and new inbound appears without a manual reload. Kept gentle (10s, only
  // when the tab is visible AND the revalidator is idle) so it doesn't churn the
  // embedded-app session token — aggressive polling caused "Authentication
  // Error" banners. Set up once via a ref (revalidator changes identity/render).
  const revalidatorRef = useRef(revalidator);
  revalidatorRef.current = revalidator;
  useEffect(() => {
    const id = setInterval(() => {
      const r = revalidatorRef.current;
      if (!document.hidden && r.state === "idle") r.revalidate();
    }, 10000);
    return () => clearInterval(id);
  }, []);

  // When the agent opens an unread thread, mark it read (clears unread + blue ticks).
  const activeUnread = conversations.find((c) => c.id === active?.id)?.unread;
  useEffect(() => {
    if (active?.id && activeUnread) {
      markReadFetcher.submit(
        { intent: "mark_read", conversationId: active.id },
        { method: "POST" },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, activeUnread]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === "unread" && !c.unread) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.phone ?? "").toLowerCase().includes(q) ||
        c.snippet.toLowerCase().includes(q)
      );
    });
  }, [conversations, filter, query]);

  const unreadCount = conversations.filter((c) => c.unread).length;

  // Reset the composer once a reply returns. The message is recorded in the
  // thread either way (a failed send shows a red ! tick), so clear the draft to
  // avoid a duplicate; toast on failure. (If auth fails the action returns no
  // data, so the draft is kept and nothing is lost.)
  useEffect(() => {
    if (replyFetcher.state === "idle" && replyFetcher.data) {
      setDraft("");
      if (!replyFetcher.data.ok) {
        toast.error(replyFetcher.data.error ?? "Send failed — see the thread.");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replyFetcher.state, replyFetcher.data]);

  // Keep the thread pinned to the newest message.
  const messagesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = messagesRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [active?.id, active?.messages.length]);

  const sendReply = () => {
    if (!active) return;
    if (!draft.trim()) {
      toast.error("Type a reply first.");
      return;
    }
    replyFetcher.submit(
      { intent: "reply", conversationId: active.id, body: draft.trim() },
      { method: "POST" },
    );
  };

  return (
    <Page
      title="Inbox"
      subtitle="WhatsApp conversations with your customers. Free-form replies allowed inside the 24-hour service window."
      primaryAction={{
        content: "New conversation",
        onAction: () => setNewOpen(true),
      }}
    >
      <div style={{ display: "flex", gap: 16, height: "calc(100dvh - 190px)", minHeight: 480 }}>
        {/* LEFT — conversation list */}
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
                  <FilterChip label={`All · ${conversations.length}`} active={filter === "all"} onClick={() => setFilter("all")} />
                  <FilterChip label={`Unread · ${unreadCount}`} active={filter === "unread"} onClick={() => setFilter("unread")} />
                </InlineStack>
              </BlockStack>
            </Box>

            <div style={SCROLL_STYLE}>
              {conversations.length === 0 ? (
                <Box padding="500">
                  <EmptyState
                    heading="No conversations yet"
                    action={{ content: "New conversation", onAction: () => setNewOpen(true) }}
                    image=""
                  >
                    <p>Start a thread with a customer, or wait for an inbound message once webhooks are live.</p>
                  </EmptyState>
                </Box>
              ) : filtered.length === 0 ? (
                <Box padding="500">
                  <EmptyState
                    heading="Nothing matches"
                    action={{ content: "Clear filters", onAction: () => { setFilter("all"); setQuery(""); } }}
                    image=""
                  >
                    <p>Try clearing the filter or searching by phone number.</p>
                  </EmptyState>
                </Box>
              ) : (
                <BlockStack gap="0">
                  {filtered.map((c) => (
                    <ConversationRow
                      key={c.id}
                      conversation={c}
                      active={c.id === active?.id}
                      onSelect={() => navigate(`/app/inbox?c=${c.id}`)}
                    />
                  ))}
                </BlockStack>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT — thread */}
        <div style={{ flex: 1, minWidth: 0, display: "flex" }}>
          <div style={PANE_STYLE}>
            {active ? (
              <>
                <Box padding="400" borderBlockEndWidth="025" borderColor="border">
                  <InlineStack align="space-between" blockAlign="center" gap="300" wrap>
                    <InlineStack gap="300" blockAlign="center">
                      <Avatar customer name={active.name} />
                      <BlockStack gap="050">
                        <Text as="span" variant="bodyMd" fontWeight="semibold">{active.name}</Text>
                        <Text as="span" tone="subdued" variant="bodySm">
                          {active.phone ?? active.waId}
                          {active.ordersCount ? ` · ${active.ordersCount} orders` : ""}
                        </Text>
                      </BlockStack>
                    </InlineStack>
                    {active.shopifyCustomerId ? (
                      <Button
                        icon={ExternalIcon}
                        url={`shopify://admin/customers/${active.shopifyCustomerId.split("/").pop()}`}
                        target="_blank"
                      >
                        View in Shopify
                      </Button>
                    ) : null}
                  </InlineStack>
                  {active.tags.length ? (
                    <Box paddingBlockStart="300">
                      <InlineStack gap="150" wrap>
                        {active.tags.map((t) => <Badge key={t}>{t}</Badge>)}
                      </InlineStack>
                    </Box>
                  ) : null}
                </Box>

                <div ref={messagesRef} style={SCROLL_STYLE}>
                  <Box padding="500">
                    <BlockStack gap="300">
                      {active.messages.length === 0 ? (
                        <InlineStack align="center">
                          <Text as="span" tone="subdued" variant="bodySm">
                            No messages yet in this thread.
                          </Text>
                        </InlineStack>
                      ) : null}
                      {active.messages.map((m) => {
                        const outgoing = m.direction === "outbound";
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
                                  {m.body ?? (m.templateName ? `Template: ${m.templateName}` : "")}
                                </Text>
                                <InlineStack gap="150" blockAlign="center" align={outgoing ? "end" : "start"}>
                                  {m.fromBot ? <Badge size="small">Bot</Badge> : null}
                                  {m.type === "template" ? (
                                    <Text as="span" tone="subdued" variant="bodySm">Template</Text>
                                  ) : null}
                                  <Text as="span" tone="subdued" variant="bodySm">{m.time}</Text>
                                  {outgoing ? <MessageTicks status={m.status} /> : null}
                                </InlineStack>
                              </BlockStack>
                            </Box>
                          </InlineStack>
                        );
                      })}
                    </BlockStack>
                  </Box>
                </div>

                <div style={{ borderTop: "1px solid var(--p-color-border)" }}>
                  <Box padding="400">
                    <BlockStack gap="300">
                      <Text as="span" tone="subdued" variant="bodySm">
                        {active.windowOpen
                          ? `${active.windowLabel} left in the customer-service window · free-form replies allowed.`
                          : "Outside the 24-hour window — free-form replies may not deliver until the customer messages again."}
                      </Text>
                      <div
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            sendReply();
                          }
                        }}
                      >
                        <TextField
                          label="Reply"
                          labelHidden
                          autoComplete="off"
                          value={draft}
                          onChange={setDraft}
                          placeholder="Type a reply…  (Enter to send, Shift+Enter for a new line)"
                          multiline={2}
                          connectedRight={
                            <Button variant="primary" icon={SendIcon} onClick={sendReply} loading={replying}>
                              Send
                            </Button>
                          }
                        />
                      </div>
                    </BlockStack>
                  </Box>
                </div>
              </>
            ) : (
              <Box padding="500">
                <BlockStack gap="300" inlineAlign="center">
                  <Text as="p" tone="subdued" variant="bodyMd">
                    {conversations.length === 0
                      ? "No conversations yet. Start one to see it here."
                      : "Select a conversation to see the thread."}
                  </Text>
                  {conversations.length === 0 ? (
                    <Button variant="primary" onClick={() => setNewOpen(true)}>New conversation</Button>
                  ) : null}
                </BlockStack>
              </Box>
            )}
          </div>
        </div>
      </div>

      <NewConversationModal open={newOpen} onClose={() => setNewOpen(false)} />
    </Page>
  );
}

function ConversationRow({
  conversation,
  active,
  onSelect,
}: {
  conversation: {
    id: string;
    name: string;
    phone: string | null;
    snippet: string;
    when: string;
    unread: boolean;
    tags: string[];
  };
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
              {conversation.snippet || conversation.phone || ""}
            </Text>
            {conversation.tags.length ? (
              <InlineStack gap="100" wrap>
                {conversation.tags.map((t) => <Badge key={t} size="small">{t}</Badge>)}
              </InlineStack>
            ) : null}
          </BlockStack>
        </InlineStack>
        <BlockStack gap="150" inlineAlign="end">
          <Text as="span" tone="subdued" variant="bodySm">{conversation.when}</Text>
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

type CustomerHit = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  ordersCount: number;
};

function NewConversationModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useAppToast();
  const navigate = useNavigate();
  const searchFetcher = useFetcher<{ customers: CustomerHit[]; error?: string }>();
  const startFetcher = useFetcher<{ ok: boolean; error?: string; conversationId?: string }>();
  const [q, setQ] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualPhone, setManualPhone] = useState("");

  const searching = searchFetcher.state !== "idle";
  const starting = startFetcher.state !== "idle";
  const results = searchFetcher.data?.customers ?? [];
  const searchError = searchFetcher.data?.error;

  // Debounced-ish search: fire on each change (Shopify search is fast enough).
  useEffect(() => {
    const term = q.trim();
    if (!open) return;
    const t = setTimeout(() => {
      if (term) searchFetcher.load(`/api/customers/search?q=${encodeURIComponent(term)}`);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, open]);

  // The conversation is created before the send, so whenever we get a
  // conversationId back, open that thread and close the modal — even if the
  // send itself failed (it shows as a failed message in the thread). Only keep
  // the modal open when no conversation was created (e.g. an invalid number).
  useEffect(() => {
    if (startFetcher.state !== "idle" || !startFetcher.data) return;
    const { ok, conversationId, error } = startFetcher.data;
    if (conversationId) {
      if (!ok) toast.error(error ?? "Message failed to send — see the thread.");
      setQ("");
      setManualName("");
      setManualPhone("");
      onClose();
      navigate(`/app/inbox?c=${conversationId}`);
    } else if (!ok) {
      toast.error(error ?? "Couldn't start the conversation.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startFetcher.state, startFetcher.data]);

  const startWith = (c: CustomerHit) => {
    startFetcher.submit(
      {
        intent: "start",
        name: c.name,
        phone: c.phone,
        shopifyCustomerId: c.id,
        ordersCount: String(c.ordersCount),
      },
      { method: "POST", action: "/app/inbox" },
    );
  };

  const startManual = () => {
    if (manualPhone.replace(/[^\d]/g, "").length < 8) {
      toast.error("Enter a valid phone number with country code.");
      return;
    }
    startFetcher.submit(
      { intent: "start", name: manualName.trim(), phone: manualPhone.trim() },
      { method: "POST", action: "/app/inbox" },
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New conversation"
      secondaryActions={[{ content: "Cancel", onAction: onClose }]}
    >
      <Modal.Section>
        <BlockStack gap="300">
          <Text as="p" variant="bodyMd" tone="subdued">
            Search a Shopify customer with a phone number. Herald sends an opening
            template to start the thread (only customers you have consent to
            message).
          </Text>
          <TextField
            label="Search customers"
            labelHidden
            autoComplete="off"
            value={q}
            onChange={setQ}
            placeholder="Search by name, email or phone"
            prefix={<Icon source={SearchIcon} tone="subdued" />}
          />
          {searching ? (
            <InlineStack align="center"><Spinner size="small" /></InlineStack>
          ) : null}
          {searchError ? (
            <Text as="p" tone="subdued" variant="bodySm">
              {searchError}
            </Text>
          ) : null}
          {!searching && !searchError && q.trim() && results.length === 0 ? (
            <Text as="p" tone="subdued" variant="bodySm">
              No customers with a phone number match “{q}”.
            </Text>
          ) : null}
          <BlockStack gap="0">
            {results.map((c) => (
              <Box key={c.id} borderBlockEndWidth="025" borderColor="border" paddingBlock="300">
                <InlineStack align="space-between" blockAlign="center" gap="300">
                  <BlockStack gap="050">
                    <Text as="span" variant="bodyMd" fontWeight="medium">{c.name}</Text>
                    <Text as="span" tone="subdued" variant="bodySm">
                      {c.phone}{c.ordersCount ? ` · ${c.ordersCount} orders` : ""}
                    </Text>
                  </BlockStack>
                  <Button onClick={() => startWith(c)} loading={starting}>
                    Start chat
                  </Button>
                </InlineStack>
              </Box>
            ))}
          </BlockStack>

          <Divider />

          <BlockStack gap="200">
            <Text as="h3" variant="headingSm">Or enter a number manually</Text>
            <Text as="p" tone="subdued" variant="bodySm">
              Only message people who have agreed to hear from you on WhatsApp.
            </Text>
            <TextField
              label="Name (optional)"
              autoComplete="off"
              value={manualName}
              onChange={setManualName}
              placeholder="e.g. Ali Ahmed"
            />
            <div
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  startManual();
                }
              }}
            >
              <TextField
                label="WhatsApp number"
                type="tel"
                autoComplete="off"
                value={manualPhone}
                onChange={setManualPhone}
                placeholder="e.g. 923001234567 (country code, no +)"
                connectedRight={
                  <Button variant="primary" onClick={startManual} loading={starting}>
                    Start chat
                  </Button>
                }
              />
            </div>
          </BlockStack>
        </BlockStack>
      </Modal.Section>
    </Modal>
  );
}
