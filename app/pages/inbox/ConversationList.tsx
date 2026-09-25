import { useEffect, useRef, useState, type UIEvent } from 'react';

import { useDebouncedValue } from '../../lib/useDebouncedValue';
import { MOBILE_MAX } from '../../lib/responsive';
import { Avatar } from '../../components/Avatar';
import { Dot } from '../../components/Dot';
import { relativeTime } from './format';
import { PANE_HEADER_STYLE, PANE_STYLE, SCROLL_STYLE, EMPTY_ILLUSTRATION } from './styles';
import { displayName, useAiStatus, useConversations, type ApiConversation, type ListFilters } from './api';

type Filter = 'all' | 'unread' | 'needs_you' | 'answered';

export function ConversationList({
    activeId,
    onSelect,
    onNewConversation,
}: {
    activeId: string | null;
    onSelect: (id: string) => void;
    onNewConversation: () => void;
}) {
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState<Filter>('all');
    const searchRef = useRef<HTMLElement & { value?: string }>(null);

    // Attach a native input listener — controlled web-component inputs are
    // fiddly; reading `.value` on input is reliable.
    useEffect(() => {
        const el = searchRef.current;
        if (!el) return;
        const handler = () => setQuery(el.value ?? '');
        el.addEventListener('input', handler);
        return () => el.removeEventListener('input', handler);
    }, []);

    const trimmed = query.trim();
    const debounced = useDebouncedValue(trimmed, 300);
    // Under 3 chars we never search — the server returns the normal list anyway.
    const search = debounced.length >= 3 ? debounced : undefined;

    const aiEnabled = useAiStatus().data?.enabled ?? false;

    const filters: ListFilters = {
        ...(search ? { search } : {}),
        ...(filter === 'unread' ? { unread: true } : {}),
        ...(filter === 'needs_you' ? { ai: 'needs_you' as const } : {}),
        ...(filter === 'answered' ? { ai: 'answered' as const } : {}),
    };
    const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useConversations(filters);
    const conversations = data?.pages.flatMap((page) => page.data) ?? [];
    const unreadCount = data?.pages[0]?.unread_count ?? 0;

    // Auto-open the first conversation, like the original — but never override a
    // deep link (?c=), and not at narrow widths (show the list first there).
    const autoSelected = useRef(false);
    useEffect(() => {
        if (!autoSelected.current && !activeId && conversations.length > 0 && window.innerWidth > MOBILE_MAX) {
            autoSelected.current = true;
            onSelect(conversations[0].id);
        }
    }, [activeId, conversations, onSelect]);

    function onScroll(event: UIEvent<HTMLDivElement>) {
        const el = event.currentTarget;
        if (hasNextPage && !isFetchingNextPage && el.scrollHeight - el.scrollTop - el.clientHeight < 200) {
            fetchNextPage();
        }
    }

    function clearFilters() {
        setFilter('all');
        setQuery('');
        if (searchRef.current) searchRef.current.value = '';
    }

    const shortHint = trimmed.length > 0 && trimmed.length < 3;

    return (
        <div style={PANE_STYLE}>
            <div style={PANE_HEADER_STYLE}>
                <s-stack direction="block" gap="small-200">
                    <s-text-field
                        ref={searchRef}
                        label="Search"
                        labelAccessibilityVisibility="exclusive"
                        placeholder="Search by name, number or message"
                    />
                    {shortHint ? <s-text color="subdued">Type at least 3 characters</s-text> : null}
                    <s-stack direction="inline" gap="small-300">
                        <s-button variant={filter === 'all' ? 'primary' : 'tertiary'} onClick={() => setFilter('all')}>
                            All
                        </s-button>
                        <s-button variant={filter === 'unread' ? 'primary' : 'tertiary'} onClick={() => setFilter('unread')}>
                            {`Unread · ${unreadCount}`}
                        </s-button>
                        {aiEnabled ? (
                            <>
                                <s-button variant={filter === 'needs_you' ? 'primary' : 'tertiary'} onClick={() => setFilter('needs_you')}>
                                    Needs you
                                </s-button>
                                <s-button variant={filter === 'answered' ? 'primary' : 'tertiary'} onClick={() => setFilter('answered')}>
                                    Answered by AI
                                </s-button>
                            </>
                        ) : null}
                    </s-stack>
                </s-stack>
            </div>

            <div style={SCROLL_STYLE} onScroll={onScroll}>
                {isLoading ? (
                    <div style={{ padding: 24, textAlign: 'center' }}>
                        <s-spinner accessibilitylabel="Loading conversations" />
                    </div>
                ) : conversations.length === 0 ? (
                    <EmptyList search={search} onClear={clearFilters} onNewConversation={onNewConversation} />
                ) : (
                    <>
                        {conversations.map((conversation) => (
                            <ConversationRow
                                key={conversation.id}
                                conversation={conversation}
                                active={conversation.id === activeId}
                                onSelect={onSelect}
                            />
                        ))}
                        {isFetchingNextPage ? (
                            <div style={{ padding: 12, textAlign: 'center' }}>
                                <s-spinner accessibilitylabel="Loading more" />
                            </div>
                        ) : null}
                    </>
                )}
            </div>
        </div>
    );
}

function EmptyList({
    search,
    onClear,
    onNewConversation,
}: {
    search?: string;
    onClear: () => void;
    onNewConversation: () => void;
}) {
    // A search/filter that matched nothing vs a genuinely empty inbox.
    const matching = Boolean(search);
    return (
        <div style={{ padding: 24, textAlign: 'center' }}>
            <img src={EMPTY_ILLUSTRATION} alt="" style={{ width: 120, opacity: 0.9, marginBottom: 12 }} />
            <s-heading>{matching ? 'Nothing matches' : 'No conversations yet'}</s-heading>
            <s-paragraph color="subdued">
                {matching
                    ? 'Try clearing the filter or searching by phone number.'
                    : 'Start a thread with a customer, or wait for an inbound message once webhooks are live.'}
            </s-paragraph>
            <div style={{ marginTop: 12 }}>
                {matching ? (
                    <s-button onClick={onClear}>Clear filters</s-button>
                ) : (
                    <s-button variant="primary" onClick={onNewConversation}>
                        New conversation
                    </s-button>
                )}
            </div>
        </div>
    );
}

function ConversationRow({
    conversation,
    active,
    onSelect,
}: {
    conversation: ApiConversation;
    active: boolean;
    onSelect: (id: string) => void;
}) {
    const name = displayName(conversation.contact);
    const preview = conversation.last_message_preview || conversation.contact?.phone || '';
    const tags = conversation.contact?.tags ?? [];

    return (
        <button
            type="button"
            onClick={() => onSelect(conversation.id)}
            style={{
                all: 'unset',
                cursor: 'pointer',
                display: 'block',
                padding: 12,
                width: '100%',
                boxSizing: 'border-box',
                background: active ? 'var(--p-color-bg-surface-selected, #f1f1f1)' : 'transparent',
                borderBottom: '1px solid var(--p-color-border, #e1e1e1)',
            }}
        >
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <Avatar name={name} />
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: conversation.unread ? 600 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {name}
                    </div>
                    <div style={{ color: '#6d7175', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {preview}
                    </div>
                    {tags.length ? (
                        <div style={{ marginTop: 4, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {tags.map((tag) => (
                                <s-badge key={tag}>{tag}</s-badge>
                            ))}
                        </div>
                    ) : null}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flex: '0 0 auto' }}>
                    <span style={{ color: '#6d7175', fontSize: 12 }}>{relativeTime(conversation.last_message_at)}</span>
                    {conversation.unread ? <Dot tone="info" /> : null}
                </div>
            </div>
        </button>
    );
}
