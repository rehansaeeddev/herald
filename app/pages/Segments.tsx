import { useState, type CSSProperties } from 'react';

import { useSegments } from '../lib/hooks/useSegments';
import { useShop } from '../lib/hooks/useShop';
import { type Segment } from './segments/api';
import { criteriaLabel } from './segments/format';
import { CreateSegmentModal } from './segments/CreateSegmentModal';
import { DeleteSegmentModal } from './segments/DeleteSegmentModal';
import { MobileCard, MobileCardList } from '../components/MobileCard';
import { useIsMobile } from '../lib/responsive';

const th: CSSProperties = { padding: '8px 10px', fontWeight: 600, whiteSpace: 'nowrap' };
const td: CSSProperties = { padding: '10px', verticalAlign: 'top' };

/**
 * Segments (item 32 port) — reusable, opted-in contact groups for campaigns.
 * A small list + create/delete. The spend criterion is shown and entered in the
 * shop's currency; deleting a segment that unsent campaigns target warns first
 * (those campaigns would broaden to all subscribed).
 */
export default function Segments() {
    const { data, isLoading, isError } = useSegments();
    const shop = useShop();
    const currency = shop.data?.currency ?? null;
    const isMobile = useIsMobile();

    const [createOpen, setCreateOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<Segment | null>(null);

    const segments = data ?? [];

    return (
        <s-page heading="Segments" inlineSize="large">
            <s-button slot="secondary-actions" onClick={() => setCreateOpen(true)}>
                Create segment
            </s-button>

            <s-paragraph color="subdued">Reusable, opted-in contact groups to target campaigns.</s-paragraph>

            <s-section>
                {isLoading ? (
                    <s-spinner accessibilitylabel="Loading segments" />
                ) : isError ? (
                    <s-banner tone="critical" heading="Couldn’t load segments">
                        <s-paragraph>Please reload the page.</s-paragraph>
                    </s-banner>
                ) : segments.length === 0 ? (
                    <div style={{ padding: 32, textAlign: 'center' }}>
                        <s-stack direction="block" gap="small-200" alignItems="center">
                            <s-heading>No segments yet</s-heading>
                            <s-paragraph color="subdued">
                                Group opted-in customers by orders, spend or tags, then broadcast to just that group from Campaigns.
                            </s-paragraph>
                            <s-button variant="primary" onClick={() => setCreateOpen(true)}>
                                Create segment
                            </s-button>
                        </s-stack>
                    </div>
                ) : isMobile ? (
                    <MobileCardList>
                        {segments.map((segment) => (
                            <MobileCard
                                key={segment.id}
                                title={
                                    <>
                                        {segment.name}
                                        {segment.is_system ? (
                                            <span style={{ marginLeft: 6 }}>
                                                <s-badge>System</s-badge>
                                            </span>
                                        ) : null}
                                    </>
                                }
                                lines={[
                                    criteriaLabel(segment.criteria, currency),
                                    `${segment.member_count.toLocaleString()} members`,
                                ]}
                                trailing={
                                    segment.is_system ? undefined : (
                                        <s-button variant="tertiary" tone="critical" onClick={() => setDeleteTarget(segment)}>
                                            Delete
                                        </s-button>
                                    )
                                }
                            />
                        ))}
                    </MobileCardList>
                ) : (
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                            <thead>
                                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--p-color-border, #e1e1e1)' }}>
                                    <th style={th}>Segment</th>
                                    <th style={th}>Criteria</th>
                                    <th style={{ ...th, textAlign: 'right' }}>Members</th>
                                    <th style={th} aria-label="Actions" />
                                </tr>
                            </thead>
                            <tbody>
                                {segments.map((segment) => (
                                    <tr key={segment.id} style={{ borderBottom: '1px solid var(--p-color-border, #f1f1f1)' }}>
                                        <td style={td}>
                                            <s-stack direction="inline" gap="small-300" alignItems="center">
                                                <span style={{ fontWeight: 600 }}>{segment.name}</span>
                                                {segment.is_system ? <s-badge>System</s-badge> : null}
                                            </s-stack>
                                        </td>
                                        <td style={{ ...td, color: '#6d7175' }}>{criteriaLabel(segment.criteria, currency)}</td>
                                        <td style={{ ...td, textAlign: 'right' }}>{segment.member_count.toLocaleString()}</td>
                                        <td style={{ ...td, textAlign: 'right' }}>
                                            {segment.is_system ? null : (
                                                <s-button variant="tertiary" tone="critical" onClick={() => setDeleteTarget(segment)}>
                                                    Delete
                                                </s-button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </s-section>

            <CreateSegmentModal open={createOpen} currency={currency} onClose={() => setCreateOpen(false)} />
            <DeleteSegmentModal segment={deleteTarget} onClose={() => setDeleteTarget(null)} onDone={() => setDeleteTarget(null)} />
        </s-page>
    );
}
