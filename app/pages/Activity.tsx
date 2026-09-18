import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';

import { api } from '../lib/api';
import { Dot } from '../components/Dot';
import { relTime } from './dashboard/format';

interface ActivityItem {
    id: string;
    category: string;
    tone: string;
    text: string;
    created_at: string;
}

interface ActivityPage {
    data: ActivityItem[];
    meta?: { next_cursor?: string | null };
}

// Single-select — the /activity endpoint filters by one category server-side, so
// a chip filters the WHOLE log, not just the rows already loaded.
const FILTERS: Array<{ value: string | null; label: string }> = [
    { value: null, label: 'All' },
    { value: 'send', label: 'Sends' },
    { value: 'reply', label: 'Replies' },
    { value: 'template', label: 'Templates' },
    { value: 'webhook', label: 'Webhooks' },
    { value: 'system', label: 'System' },
];

function useActivity(category: string | null) {
    return useInfiniteQuery({
        queryKey: ['activity', 'page', category ?? 'all'],
        queryFn: ({ pageParam, signal }) =>
            api.get<ActivityPage>('/activity', {
                params: { category: category ?? undefined, cursor: pageParam, per_page: 30 },
                signal,
            }),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.meta?.next_cursor ?? undefined,
    });
}

/**
 * Activity — the full append-only event log behind the Dashboard's "View all".
 * Ported from the original mock page, but wired to the real cursor-paginated
 * /activity endpoint. Two things the original faked are dropped, not reproduced:
 * an "Export" button that only toasted (no export exists), and a free-text search
 * that would have searched only the rows already loaded, never the whole log.
 */
export default function Activity() {
    // Each chip refetches from the server rather than filtering in the browser.
    const [category, setCategory] = useState<string | null>(null);
    const { data, isLoading, isError, fetchNextPage, hasNextPage, isFetchingNextPage } = useActivity(category);

    const items = data?.pages.flatMap((page) => page.data) ?? [];

    return (
        <s-page heading="Activity">
            <s-link slot="breadcrumb-actions" href="/">
                Dashboard
            </s-link>

            <s-paragraph color="subdued">Every send, reply and system event Herald has recorded.</s-paragraph>

            <s-section>
                <s-stack direction="block" gap="base">
                    <s-stack direction="inline" gap="small-300">
                        {FILTERS.map((filter) => (
                            <s-button
                                key={filter.label}
                                variant={category === filter.value ? 'primary' : 'tertiary'}
                                onClick={() => setCategory(filter.value)}
                            >
                                {filter.label}
                            </s-button>
                        ))}
                    </s-stack>

                    {isLoading ? (
                        <s-spinner accessibilitylabel="Loading activity" />
                    ) : isError ? (
                        <s-banner tone="critical" heading="Couldn't load activity">
                            <s-paragraph>Please reload the page.</s-paragraph>
                        </s-banner>
                    ) : items.length === 0 ? (
                        <s-box padding="large">
                            <s-stack direction="block" gap="small-300" alignItems="center">
                                <s-text fontWeight="bold">{category ? 'No events in this category' : 'No activity yet'}</s-text>
                                <s-text color="subdued">
                                    {category
                                        ? 'Try another category, or check back once more has happened.'
                                        : 'Activity will appear here once Herald is live.'}
                                </s-text>
                            </s-stack>
                        </s-box>
                    ) : (
                        <s-stack direction="block" gap="small">
                            {items.map((item) => (
                                <s-stack
                                    key={item.id}
                                    direction="inline"
                                    justifyContent="space-between"
                                    alignItems="start"
                                    gap="small"
                                >
                                    <s-stack direction="inline" alignItems="start" gap="small-200">
                                        <Dot tone={item.tone} />
                                        <s-text>{item.text}</s-text>
                                    </s-stack>
                                    <s-text color="subdued">{relTime(item.created_at)}</s-text>
                                </s-stack>
                            ))}

                            {hasNextPage ? (
                                <div>
                                    <s-button
                                        variant="tertiary"
                                        onClick={() => fetchNextPage()}
                                        loading={isFetchingNextPage || undefined}
                                    >
                                        Load more
                                    </s-button>
                                </div>
                            ) : null}
                        </s-stack>
                    )}
                </s-stack>
            </s-section>
        </s-page>
    );
}
