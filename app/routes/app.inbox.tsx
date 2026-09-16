import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, useNavigate } from "react-router";
import {
  Avatar,
  Badge,
  Banner,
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
  Tooltip,
} from "@shopify/polaris";
import { SearchIcon, SendIcon, ExternalIcon } from "@shopify/polaris-icons";
import type { ChangeEvent, CSSProperties } from "react";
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
  resolveConversation,
  setContactOptIn,
  startConversation,
  type ConversationThread,
} from "../lib/conversation.server";
import {
  markMessageRead,
  mediaKind,
  sendMediaMessage,
  sendTemplateMessage,
  sendTextMessage,
  uploadMedia,
} from "../lib/whatsapp.server";
import { normalizeWaId } from "../lib/phone";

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

// Herald's own empty-state illustration (public/empty-state.svg).
const EMPTY_ILLUSTRATION = "/empty-state.svg";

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
    const waId = normalizeWaId(rawPhone);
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

  // Send a media attachment (image/document) — uploads to Meta then sends.
  if (intent === "send_media") {
    const conversationId = String(form.get("conversationId") ?? "");
    const file = form.get("file");
    if (!conversationId || !file || typeof file === "string") {
      return { ok: false, error: "No file to send." };
    }
    const to = await getConversationRecipient(shop, conversationId);
    if (!to) return { ok: false, error: "Couldn't find the recipient." };

    const mime = file.type || "application/octet-stream";
    const up = await uploadMedia(shop, {
      data: await file.arrayBuffer(),
      mime,
      filename: file.name || "file",
    });
    if (!up.ok) return { ok: false, error: up.error };

    const kind = mediaKind(mime);
    const result = await sendMediaMessage(shop, {
      to,
      mediaId: up.mediaId,
      kind,
      filename: file.name,
    });
    await recordOutbound(shop, conversationId, {
      type: kind,
      mediaId: up.mediaId,
      mediaType: kind,
      waMessageId: result.ok ? result.messageId : null,
      status: result.ok ? "sent" : "failed",
    });
    return { ok: result.ok, error: result.ok ? undefined : result.error };
  }

  // Record or withdraw a contact's marketing consent (opt-in).
  if (intent === "set_optin") {
    const waId = String(form.get("waId") ?? "");
    const optIn = String(form.get("optIn") ?? "") === "true";
    if (waId) await setContactOptIn(shop, waId, optIn);
    return { ok: true };
  }

  // Mark a conversation resolved (closed).
  if (intent === "resolve") {
    const conversationId = String(form.get("conversationId") ?? "");
    if (conversationId) await resolveConversation(shop, conversationId);
    return { ok: true };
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
  const resolveFetcher = useFetcher<{ ok: boolean }>();
  const mediaFetcher = useFetcher<{ ok: boolean; error?: string }>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mediaFetcher.state === "idle" && mediaFetcher.data && !mediaFetcher.data.ok) {
      toast.error(mediaFetcher.data.error ?? "Couldn't send the attachment.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaFetcher.state, mediaFetcher.data]);

  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && active) {
      const fd = new FormData();
      fd.append("intent", "send_media");
      fd.append("conversationId", active.id);
      fd.append("file", file);
      mediaFetcher.submit(fd, { method: "POST", encType: "multipart/form-data" });
    }
    e.target.value = ""; // allow re-selecting the same file
  };

  const resolveConversationNow = () => {
    if (!active) return;
    resolveFetcher.submit(
      { intent: "resolve", conversationId: active.id },
      { method: "POST" },
    );
  };
  useEffect(() => {
    if (resolveFetcher.state === "idle" && resolveFetcher.data?.ok) {
      toast.success("Conversation resolved.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolveFetcher.state, resolveFetcher.data]);

  // NOTE: background polling was removed — in the embedded app it fired a storm
  // of session-token requests that churned App Bridge auth and caused
  // "Authentication Error" banners + failed sends. The inbox still refreshes on
  // navigation and after each action (fetcher submits auto-revalidate). Reload
  // to see brand-new inbound. A smarter live-update (dedicated endpoint) can be
  // added later without re-authenticating the whole route on a timer.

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
    // NOTE (Section 4 — AI, not built yet): the mockup's "AI Auto-Pilot
    // Settings" action belongs here as another secondaryAction, e.g.
    //   { content: "AI Auto-Pilot", url: "/app/chatbot" }
    // Left out until the AI layer is built.
    <Page
      fullWidth
      title="Inbox"
      subtitle="WhatsApp conversations with your customers. Free-form replies allowed inside the 24-hour service window."
      primaryAction={{
        content: "New conversation",
        onAction: () => setNewOpen(true),
      }}
      secondaryActions={[{ content: "Broadcast message", url: "/app/campaigns" }]}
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
                    image={EMPTY_ILLUSTRATION}
                  >
                    <p>Start a thread with a customer, or wait for an inbound message once webhooks are live.</p>
                  </EmptyState>
                </Box>
              ) : filtered.length === 0 ? (
                <Box padding="500">
                  <EmptyState
                    heading="Nothing matches"
                    action={{ content: "Clear filters", onAction: () => { setFilter("all"); setQuery(""); } }}
                    image={EMPTY_ILLUSTRATION}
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
                        <InlineStack gap="200" blockAlign="center">
                          <Text as="span" variant="bodyMd" fontWeight="semibold">{active.name}</Text>
                          <Badge tone="success">WhatsApp</Badge>
                        </InlineStack>
                        <InlineStack gap="150" blockAlign="center">
                          {active.windowOpen ? <Dot tone="success" /> : null}
                          <Text as="span" tone="subdued" variant="bodySm">
                            {active.windowOpen ? "Online now" : (active.phone ?? active.waId)}
                          </Text>
                        </InlineStack>
                      </BlockStack>
                    </InlineStack>
                    <InlineStack gap="200" blockAlign="center">
                      {active.shopifyCustomerId ? (
                        <Button
                          icon={ExternalIcon}
                          url={`shopify://admin/customers/${active.shopifyCustomerId.split("/").pop()}`}
                          target="_blank"
                        >
                          View profile
                        </Button>
                      ) : null}
                      <Button
                        onClick={resolveConversationNow}
                        loading={resolveFetcher.state !== "idle"}
                      >
                        Resolve
                      </Button>
                    </InlineStack>
                  </InlineStack>
                  {active.tags.length ? (
                    <Box paddingBlockStart="300">
                      <InlineStack gap="150" wrap>
                        {active.tags.map((t) => <Badge key={t}>{t}</Badge>)}
                      </InlineStack>
                    </Box>
                  ) : null}
                </Box>

                {/* 24-hour service window notice. Meta rejects free-form sends
                    outside the window (error 131047) — warn the agent up front so
                    they re-engage with an approved template instead of hitting a
                    failed send. */}
                {!active.windowOpen ? (
                  <Box padding="400" paddingBlockEnd="0">
                    <Banner tone="warning" title="Outside the 24-hour service window">
                      <p>
                        {active.name} hasn’t messaged in over 24 hours, so free-form
                        replies won’t deliver. Send an approved template to re-engage —
                        the customer’s reply reopens the window.
                      </p>
                    </Banner>
                  </Box>
                ) : null}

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
                                {m.mediaId && m.mediaType === "image" ? (
                                  <MediaImage id={m.mediaId} />
                                ) : m.mediaId ? (
                                  <Badge>{`${m.mediaType ?? "file"} attachment`}</Badge>
                                ) : (
                                  <Text as="p" variant="bodyMd">
                                    {m.body ?? (m.templateName ? `Template: ${m.templateName}` : "")}
                                  </Text>
                                )}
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

                      {/* Composer toolbar. AI Suggest is Section 4 — commented out:
                      <Button size="slim" onClick={aiSuggest}>AI Suggest</Button>
                      */}
                      <InlineStack gap="200" blockAlign="center">
                        <Tooltip content="Insert a template — coming soon">
                          <Button size="slim" disabled>Templates</Button>
                        </Tooltip>
                        <Button
                          size="slim"
                          onClick={() => fileInputRef.current?.click()}
                          loading={mediaFetcher.state !== "idle"}
                          disabled={!active.windowOpen}
                        >
                          Attach
                        </Button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*,application/pdf"
                          style={{ display: "none" }}
                          onChange={onPickFile}
                        />
                        <Tooltip content="Emoji — coming soon">
                          <Button size="slim" disabled>😊</Button>
                        </Tooltip>
                      </InlineStack>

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

        {/* CONTEXT — Shopify customer panel (right) */}
        {active ? <CustomerContext thread={active} /> : null}
      </div>

      <NewConversationModal open={newOpen} onClose={() => setNewOpen(false)} />
    </Page>
  );
}

/**
 * Renders an inbound image by fetching the proxy through App Bridge (which
 * attaches the session token) → blob → object URL. An <img src> to the proxy
 * wouldn't carry the token, so we fetch it in JS instead.
 */
function MediaImage({ id }: { id: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    fetch(`/api/media/${id}`)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error("media"))))
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  if (failed) return <Text as="span" tone="subdued" variant="bodySm">Image unavailable</Text>;
  if (!src) return <Spinner size="small" />;
  return (
    <img
      src={src}
      alt="Attachment"
      style={{ maxWidth: 220, borderRadius: 8, display: "block" }}
    />
  );
}

function formatMoney(cents: number): string {
  // Currency isn't stored per-contact yet; display in major units.
  return `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <BlockStack gap="050">
      <Text as="span" tone="subdued" variant="bodySm">{label}</Text>
      <Text as="span" variant="bodyMd" fontWeight="semibold">{value}</Text>
    </BlockStack>
  );
}

/** Right-hand Shopify customer panel. */
function CustomerContext({ thread }: { thread: ConversationThread }) {
  const adminId = thread.shopifyCustomerId?.split("/").pop();
  const optInFetcher = useFetcher();
  const optInBusy = optInFetcher.state !== "idle";
  return (
    <div style={{ flex: "0 0 320px", maxWidth: 320, minWidth: 0, display: "flex" }}>
      <div style={PANE_STYLE}>
        <Box padding="400" borderBlockEndWidth="025" borderColor="border">
          <InlineStack align="space-between" blockAlign="center">
            <Text as="h2" variant="headingSm">Customer context</Text>
            {adminId ? (
              <Button
                variant="plain"
                icon={ExternalIcon}
                url={`shopify://admin/customers/${adminId}`}
                target="_blank"
              >
                Shopify
              </Button>
            ) : null}
          </InlineStack>
        </Box>

        <div style={SCROLL_STYLE}>
          <Box padding="400">
            <BlockStack gap="400">
              <InlineStack gap="300" blockAlign="center">
                <Avatar customer name={thread.name} />
                <BlockStack gap="050">
                  <Text as="span" variant="bodyMd" fontWeight="semibold">{thread.name}</Text>
                  <Text as="span" tone="subdued" variant="bodySm">
                    {thread.email ?? thread.phone ?? thread.waId}
                  </Text>
                </BlockStack>
              </InlineStack>

              <InlineStack gap="500" wrap>
                <Stat label="Total spend" value={formatMoney(thread.totalSpendCents)} />
                <Stat label="Orders" value={String(thread.ordersCount)} />
                <Stat label="Customer since" value={thread.customerSince ?? "—"} />
              </InlineStack>

              <Divider />

              {/* Marketing consent (Tier 1 — required before marketing sends). */}
              <BlockStack gap="200">
                <Text as="h3" variant="headingSm">Marketing consent</Text>
                <InlineStack align="space-between" blockAlign="center" gap="200">
                  <Badge tone={thread.optIn ? "success" : "warning"}>
                    {thread.optIn
                      ? `Opted in${thread.optInLabel ? ` · ${thread.optInLabel}` : ""}`
                      : "Not opted in"}
                  </Badge>
                  <Button
                    size="slim"
                    loading={optInBusy}
                    onClick={() =>
                      optInFetcher.submit(
                        {
                          intent: "set_optin",
                          waId: thread.waId,
                          optIn: String(!thread.optIn),
                        },
                        { method: "POST", action: "/app/inbox" },
                      )
                    }
                  >
                    {thread.optIn ? "Withdraw" : "Mark opted in"}
                  </Button>
                </InlineStack>
                <Text as="p" tone="subdued" variant="bodySm">
                  Only send marketing templates to customers who have opted in.
                </Text>
              </BlockStack>

              <Divider />

              {/* Active order — live details need the read_orders scope (Tier 2). */}
              <BlockStack gap="200">
                <Text as="h3" variant="headingSm">Active order</Text>
                <Box background="bg-surface-secondary" borderRadius="200" padding="300">
                  <Text as="p" tone="subdued" variant="bodySm">
                    Live order details (items, fulfillment status, shipping address)
                    need the read_orders scope. Add it to sync the customer’s latest
                    order here.
                  </Text>
                </Box>
              </BlockStack>

              {thread.tags.length ? (
                <>
                  <Divider />
                  <BlockStack gap="200">
                    <Text as="h3" variant="headingSm">Customer tags</Text>
                    <InlineStack gap="150" wrap>
                      {thread.tags.map((t) => <Badge key={t}>{t}</Badge>)}
                    </InlineStack>
                  </BlockStack>
                </>
              ) : null}

              {/* Agent notes + AI summary are Section 4 — omitted until built. */}
            </BlockStack>
          </Box>
        </div>
      </div>
    </div>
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
