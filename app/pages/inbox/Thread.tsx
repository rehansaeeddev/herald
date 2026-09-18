import { useEffect, useLayoutEffect, useRef, type UIEvent } from 'react';

import { Avatar } from '../../components/Avatar';
import { Dot } from '../../components/Dot';
import { MessageTicks } from '../../components/MessageTicks';
import { MediaImage } from './MediaImage';
import { formatTime } from './format';
import { PANE_HEADER_STYLE, PANE_STYLE, SCROLL_STYLE } from './styles';
import { displayName, useMarkRead, useResolve, useThread, type ApiConversation, type ApiMessage } from './api';

export function Thread({ conversationId }: { conversationId: string | null }) {
    const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useThread(conversationId);
    const resolve = useResolve();
    const markRead = useMarkRead();

    const pages = data?.pages ?? [];
    const conversation = pages[0]?.conversation;
    // Pages arrive newest-first; flatten then reverse → oldest-first for display.
    const messages = pages.flatMap((page) => page.data).reverse();
    const newestId = messages[messages.length - 1]?.id;

    const scrollRef = useRef<HTMLDivElement>(null);
    const nearBottom = useRef(true);
    const prevConversationId = useRef<string | null>(null);
    const prevPageCount = useRef(0);
    const prevScrollHeight = useRef(0);

    // Auto mark-read once when opening an unread thread.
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
            prevConversationId.current = conversationId; // new thread → jump to newest
            el.scrollTop = el.scrollHeight;
            nearBottom.current = true;
        } else if (pages.length > prevPageCount.current) {
            // Older page prepended → keep the reading position steady.
            el.scrollTop += el.scrollHeight - prevScrollHeight.current;
        } else if (nearBottom.current) {
            el.scrollTop = el.scrollHeight; // new message while at the bottom → follow
        }

        prevPageCount.current = pages.length;
        prevScrollHeight.current = el.scrollHeight;
    }, [conversationId, pages.length, newestId]);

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
                                <span>
                                    {conversation.window_open ? 'Online now' : conversation.contact?.phone || conversation.contact?.wa_id}
                                </span>
                            </div>
                        </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        {adminId ? (
                            <s-button variant="tertiary" icon="external" href={`shopify://admin/customers/${adminId}`} target="_blank">
                                View profile
                            </s-button>
                        ) : null}
                        <s-button onClick={() => resolve.mutate(conversation.id)} loading={resolve.isPending || undefined}>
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
                            {name} hasn't messaged in over 24 hours, so free-form replies won't deliver. Send an
                            approved template to re-engage — the customer's reply reopens the window.
                        </s-paragraph>
                    </s-banner>
                </div>
            ) : null}

            <div ref={scrollRef} style={SCROLL_STYLE} onScroll={onScroll}>
                <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {hasNextPage ? (
                        <div style={{ textAlign: 'center' }}>
                            <s-button
                                variant="tertiary"
                                onClick={() => fetchNextPage()}
                                loading={isFetchingNextPage || undefined}
                            >
                                Load older messages
                            </s-button>
                        </div>
                    ) : null}

                    {messages.length === 0 ? (
                        <div style={{ textAlign: 'center', color: '#6d7175', fontSize: 13 }}>No messages yet in this thread.</div>
                    ) : (
                        messages.map((message) => <MessageBubble key={message.id} message={message} />)
                    )}
                </div>
            </div>
        </div>
    );
}

function MessageBubble({ message }: { message: ApiMessage }) {
    const outgoing = message.direction === 'outbound';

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
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <MessageBody message={message} />
                    <div
                        style={{
                            display: 'flex',
                            gap: 6,
                            alignItems: 'center',
                            justifyContent: outgoing ? 'flex-end' : 'flex-start',
                            color: '#6d7175',
                            fontSize: 12,
                        }}
                    >
                        {message.from_bot ? <s-badge>Bot</s-badge> : null}
                        {message.type === 'template' ? <span>Template</span> : null}
                        <span>{formatTime(message.created_at)}</span>
                        {outgoing ? <MessageTicks status={message.status} /> : null}
                    </div>
                </div>
            </div>
        </div>
    );
}

function MessageBody({ message }: { message: ApiMessage }) {
    if (message.media_id && message.media_type === 'image') {
        return <MediaImage id={message.media_id} />;
    }
    if (message.media_id) {
        return <s-badge>{`${message.media_type ?? 'file'} attachment`}</s-badge>;
    }
    return <span>{message.body ?? (message.template_name ? `Template: ${message.template_name}` : '')}</span>;
}

function Placeholder({ text }: { text: string }) {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, padding: 40, textAlign: 'center' }}>
            <s-text color="subdued">{text}</s-text>
        </div>
    );
}

export type { ApiConversation };
