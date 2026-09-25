import { useEffect, useLayoutEffect, useRef, useState, type UIEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { ApiError, newIdempotencyKey } from '../../lib/api';
import { toastError, toastSuccess } from '../../lib/toast';
import { Avatar } from '../../components/Avatar';
import { Dot } from '../../components/Dot';
import { MessageTicks } from '../../components/MessageTicks';
import { Composer } from './Composer';
import { MediaImage } from './MediaImage';
import { MediaAudio, MediaDocument, MediaSticker, MediaVideo } from './MediaAttachment';
import { mediaNoun, messageKind } from './messageKind';
import { TemplatePicker } from './TemplatePicker';
import { formatTime } from './format';
import { PANE_HEADER_STYLE, PANE_STYLE, SCROLL_STYLE } from './styles';
import {
    displayName,
    useAiPause,
    useAiStatus,
    useMarkRead,
    useReply,
    useResolve,
    useThread,
    type ApiMessage,
    type ApiTemplate,
    type ContactsPayload,
    type LocationPayload,
    type ReplyPayload,
} from './api';

interface PendingMessage {
    key: string;
    type: 'text' | 'template' | 'media';
    body: string | null;
    templateName: string | null;
    status: 'sending' | 'failed';
    error?: string;
    payload: ReplyPayload | FormData;
}

export function Thread({ conversationId }: { conversationId: string | null }) {
    const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useThread(conversationId);
    const resolve = useResolve();
    const markRead = useMarkRead();
    const reply = useReply();
    const aiStatus = useAiStatus();
    const aiPause = useAiPause();
    const queryClient = useQueryClient();

    const pages = data?.pages ?? [];
    const conversation = pages[0]?.conversation;
    const serverMessages = pages.flatMap((page) => page.data).reverse(); // oldest-first
    const newestId = serverMessages[serverMessages.length - 1]?.id;

    const [pending, setPending] = useState<PendingMessage[]>([]);

    // Drop a "sending" bubble once its real row arrives (matched by the key).
    useEffect(() => {
        const serverKeys = new Set(serverMessages.map((m) => m.client_message_id).filter(Boolean));
        setPending((list) => list.filter((p) => !(p.status === 'sending' && serverKeys.has(p.key))));
    }, [serverMessages]);

    // A failed pending bubble (with retry) hides the server's failed row for that key.
    const failedKeys = new Set(pending.filter((p) => p.status === 'failed').map((p) => p.key));
    const visibleServer = serverMessages.filter((m) => !m.client_message_id || !failedKeys.has(m.client_message_id));

    const scrollRef = useRef<HTMLDivElement>(null);
    const nearBottom = useRef(true);
    const prevConversationId = useRef<string | null>(null);
    const prevPageCount = useRef(0);
    const prevScrollHeight = useRef(0);

    const markedRef = useRef<string | null>(null);
    useEffect(() => {
        if (conversation?.unread && markedRef.current !== conversation.id) {
            markedRef.current = conversation.id;
            markRead.mutate(conversation.id);
        }
    }, [conversation?.unread, conversation?.id, markRead]);

    function onScroll(event: UIEvent<HTMLDivElement>) {
        const el = event.currentTarget;
        nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    }

    useLayoutEffect(() => {
        const el = scrollRef.current;
        if (!el) return;
        if (prevConversationId.current !== conversationId) {
            prevConversationId.current = conversationId;
            el.scrollTop = el.scrollHeight;
            nearBottom.current = true;
        } else if (pages.length > prevPageCount.current) {
            el.scrollTop += el.scrollHeight - prevScrollHeight.current; // older page prepended
        } else if (nearBottom.current) {
            el.scrollTop = el.scrollHeight;
        }
        prevPageCount.current = pages.length;
        prevScrollHeight.current = el.scrollHeight;
    }, [conversationId, pages.length, newestId, pending.length]);

    function send(message: PendingMessage) {
        setPending((list) =>
            list.some((p) => p.key === message.key)
                ? list.map((p) => (p.key === message.key ? { ...message, status: 'sending', error: undefined } : p))
                : [...list, message],
        );
        reply.mutate(
            { id: conversationId!, payload: message.payload },
            {
                onSuccess: () => queryClient.invalidateQueries({ queryKey: ['thread', conversationId] }),
                onError: (error) => {
                    const text = error instanceof ApiError ? error.message : 'Send failed.';
                    setPending((list) => list.map((p) => (p.key === message.key ? { ...p, status: 'failed', error: text } : p)));
                    toastError(text);
                },
            },
        );
    }

    function sendText(body: string) {
        const key = newIdempotencyKey();
        send({ key, type: 'text', body, templateName: null, status: 'sending', payload: { type: 'text', body, client_message_id: key } });
    }

    function sendTemplate(template: ApiTemplate, components: unknown[]) {
        const key = newIdempotencyKey();
        send({
            key,
            type: 'template',
            body: null,
            templateName: template.name,
            status: 'sending',
            payload: { type: 'template', template: template.name, language: template.language, components, client_message_id: key },
        });
    }

    function sendMedia(file: File) {
        const key = newIdempotencyKey();
        const form = new FormData();
        form.append('type', 'media');
        form.append('file', file);
        form.append('client_message_id', key);
        send({ key, type: 'media', body: file.name, templateName: null, status: 'sending', payload: form });
    }

    if (conversationId === null) {
        return (
            <div style={PANE_STYLE}>
                <Placeholder text="Select a conversation to see the thread." />
            </div>
        );
    }

    if (isLoading || !conversation) {
        return (
            <div style={PANE_STYLE}>
                <div style={{ padding: 24, textAlign: 'center' }}>
                    <s-spinner accessibilitylabel="Loading conversation" />
                </div>
            </div>
        );
    }

    const name = displayName(conversation.contact);
    const adminId = conversation.contact?.shopify_customer_id?.split('/').pop();
    const templateModalId = `template-picker-${conversation.id}`;

    return (
        <div style={PANE_STYLE}>
            <div style={PANE_HEADER_STYLE}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', minWidth: 0 }}>
                        <Avatar name={name} />
                        <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                <span style={{ fontWeight: 600 }}>{name}</span>
                                <s-badge tone="success">WhatsApp</s-badge>
                            </div>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center', color: '#6d7175', fontSize: 13 }}>
                                {conversation.window_open ? <Dot tone="success" /> : null}
                                <span>{conversation.window_open ? 'Online now' : conversation.contact?.phone || conversation.contact?.wa_id}</span>
                            </div>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        {adminId ? (
                            <s-button variant="tertiary" icon="external" href={`shopify://admin/customers/${adminId}`} target="_blank">
                                View profile
                            </s-button>
                        ) : null}
                        {aiStatus.data?.enabled ? (
                            <s-button
                                variant="tertiary"
                                onClick={() =>
                                    aiPause.mutate(
                                        { id: conversation.id, paused: !conversation.ai_paused },
                                        {
                                            onSuccess: () => toastSuccess(conversation.ai_paused ? 'AI resumed for this chat.' : 'AI paused for this chat.'),
                                            onError: () => toastError('Could not update the assistant.'),
                                        },
                                    )
                                }
                                loading={aiPause.isPending || undefined}
                            >
                                {conversation.ai_paused ? 'Resume AI' : 'Pause AI'}
                            </s-button>
                        ) : null}
                        <s-button
                            onClick={() =>
                                resolve.mutate(conversation.id, {
                                    onSuccess: () => toastSuccess('Conversation resolved.'),
                                    onError: (error) =>
                                        toastError(error instanceof ApiError ? error.message : 'Could not resolve.'),
                                })
                            }
                            loading={resolve.isPending || undefined}
                        >
                            Resolve
                        </s-button>
                    </div>
                </div>
                {conversation.tags.length ? (
                    <div style={{ marginTop: 8, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {conversation.tags.map((tag) => (
                            <s-badge key={tag}>{tag}</s-badge>
                        ))}
                    </div>
                ) : null}
            </div>

            {!conversation.window_open ? (
                <div style={{ padding: 16, paddingBottom: 0 }}>
                    <s-banner tone="warning" heading="Outside the 24-hour service window">
                        <s-paragraph>
                            {name} hasn’t messaged in over 24 hours, so free-form replies won’t deliver. Send an
                            approved template to re-engage — the customer’s reply reopens the window.
                        </s-paragraph>
                    </s-banner>
                </div>
            ) : null}

            <div ref={scrollRef} style={SCROLL_STYLE} onScroll={onScroll}>
                <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {hasNextPage ? (
                        <div style={{ textAlign: 'center' }}>
                            <s-button variant="tertiary" onClick={() => fetchNextPage()} loading={isFetchingNextPage || undefined}>
                                Load older messages
                            </s-button>
                        </div>
                    ) : null}

                    {visibleServer.length === 0 && pending.length === 0 ? (
                        <div style={{ textAlign: 'center', color: '#6d7175', fontSize: 13, padding: '32px 16px' }}>
                            <div style={{ fontWeight: 600, marginBottom: 4 }}>No messages yet</div>
                            <div>
                                {conversation.window_open
                                    ? 'Send the first message to start the conversation.'
                                    : 'Send an approved template to start the conversation.'}
                            </div>
                        </div>
                    ) : (
                        <>
                            {visibleServer.map((message) => (
                                <MessageBubble key={message.id} message={message} />
                            ))}
                            {pending.map((message) => (
                                <PendingBubble key={message.key} message={message} onRetry={() => send(message)} />
                            ))}
                        </>
                    )}
                </div>
            </div>

            <Composer
                conversationId={conversation.id}
                aiEnabled={aiStatus.data?.enabled ?? false}
                windowOpen={conversation.window_open}
                windowExpiresAt={conversation.window_expires_at}
                sending={reply.isPending}
                onSendText={sendText}
                onSendMedia={sendMedia}
                templateModalId={templateModalId}
            />
            <TemplatePicker modalId={templateModalId} customerName={conversation.contact?.name} onSend={sendTemplate} />
        </div>
    );
}

function Bubble({ outgoing, children }: { outgoing: boolean; children: React.ReactNode }) {
    return (
        <div style={{ display: 'flex', justifyContent: outgoing ? 'flex-end' : 'flex-start' }}>
            <div
                style={{
                    maxWidth: '72%',
                    background: outgoing ? 'var(--p-color-bg-surface-secondary, #f6f6f7)' : 'var(--p-color-bg-surface, #fff)',
                    border: '1px solid var(--p-color-border, #e1e1e1)',
                    borderRadius: 12,
                    padding: 10,
                }}
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{children}</div>
            </div>
        </div>
    );
}

function MessageBubble({ message }: { message: ApiMessage }) {
    const outgoing = message.direction === 'outbound';
    return (
        <Bubble outgoing={outgoing}>
            <MessageBody message={message} />
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: outgoing ? 'flex-end' : 'flex-start', color: '#6d7175', fontSize: 12 }}>
                {message.from_bot ? <s-badge>Bot</s-badge> : null}
                {message.type === 'template' ? <span>Template</span> : null}
                <span>{formatTime(message.created_at)}</span>
                {outgoing ? <MessageTicks status={message.status} /> : null}
            </div>
            {message.reaction_emoji ? (
                // The customer's reaction, attached to the message it targets (item 55).
                <div
                    style={{ display: 'flex', justifyContent: outgoing ? 'flex-end' : 'flex-start', marginTop: 2 }}
                    aria-label={`Reacted ${message.reaction_emoji}`}
                >
                    <span
                        style={{
                            fontSize: 15,
                            lineHeight: 1,
                            padding: '2px 6px',
                            borderRadius: 999,
                            background: 'var(--p-color-bg-surface-secondary, #f1f1f1)',
                            border: '1px solid var(--p-color-border, #e1e1e1)',
                        }}
                    >
                        {message.reaction_emoji}
                    </span>
                </div>
            ) : null}
        </Bubble>
    );
}

function PendingBubble({ message, onRetry }: { message: PendingMessage; onRetry: () => void }) {
    return (
        <Bubble outgoing>
            <span>{message.body ?? (message.templateName ? `Template: ${message.templateName}` : '')}</span>
            {message.status === 'failed' ? (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'flex-end', color: '#c9231b', fontSize: 12 }}>
                    <span>{message.error ?? 'Send failed.'}</span>
                    <s-button variant="tertiary" onClick={onRetry}>
                        Retry
                    </s-button>
                </div>
            ) : (
                <div style={{ display: 'flex', justifyContent: 'flex-end', color: '#6d7175', fontSize: 12 }}>Sending…</div>
            )}
        </Bubble>
    );
}

function MessageBody({ message }: { message: ApiMessage }) {
    switch (messageKind(message)) {
        case 'location':
            return <LocationBody payload={message.payload as LocationPayload} />;
        case 'contacts':
            return <ContactsBody payload={message.payload as ContactsPayload} />;
        case 'media-unavailable':
            return <s-text color="subdued">{`This ${mediaNoun(message.media_type, message.is_voice)} is no longer available.`}</s-text>;
        case 'image':
            return <MediaImage id={message.media_id!} />;
        case 'sticker':
            return <MediaSticker id={message.media_id!} />;
        case 'audio':
            return <MediaAudio id={message.media_id!} isVoice={message.is_voice} />;
        case 'video':
            return <MediaVideo id={message.media_id!} />;
        case 'document':
            return <MediaDocument id={message.media_id!} filename={message.media_filename} caption={message.body} />;
        case 'media-other':
            return <s-badge>{`${message.media_type ?? 'file'} attachment`}</s-badge>;
        default:
            return <span>{message.body ?? (message.template_name ? `Template: ${message.template_name}` : '')}</span>;
    }
}

function LocationBody({ payload }: { payload: LocationPayload }) {
    const label = payload.name || payload.address || 'Shared location';
    const hasCoords = payload.latitude != null && payload.longitude != null;
    const maps = hasCoords ? `https://www.google.com/maps/search/?api=1&query=${payload.latitude},${payload.longitude}` : undefined;
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontWeight: 600 }}>📍 {label}</span>
            {payload.address && payload.address !== label ? (
                <span style={{ color: '#6d7175', fontSize: 13 }}>{payload.address}</span>
            ) : null}
            {maps ? (
                <s-link href={maps} target="_blank">
                    Open in Maps
                </s-link>
            ) : null}
        </div>
    );
}

function ContactsBody({ payload }: { payload: ContactsPayload }) {
    const cards = payload.contacts ?? [];
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {cards.map((card, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontWeight: 600 }}>👤 {card.name || 'Contact'}</span>
                    {(card.phones ?? []).map((phone, j) => {
                        // wa.me needs digits only; fall back to the raw number stripped.
                        const wa = phone.wa_id ?? phone.phone.replace(/[^0-9]/g, '');
                        return (
                            <s-link key={j} href={`https://wa.me/${wa}`} target="_blank">
                                {phone.phone}
                            </s-link>
                        );
                    })}
                </div>
            ))}
        </div>
    );
}

function Placeholder({ text }: { text: string }) {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 40, textAlign: 'center' }}>
            <s-text color="subdued">{text}</s-text>
        </div>
    );
}
