import { useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router';

import { useCampaignMetrics, useCampaigns, type Campaign, type CampaignStatus } from './campaigns/api';
import { audienceLine, statusBadge } from './campaigns/format';
import { CreateCampaignModal } from './campaigns/CreateCampaignModal';
import { MobileCard, MobileCardList } from '../components/MobileCard';
import { useIsMobile } from '../lib/responsive';

const th: CSSProperties = { padding: '8px 10px', fontWeight: 600, whiteSpace: 'nowrap' };
const td: CSSProperties = { padding: '10px', verticalAlign: 'top' };

const TABS: { id: 'all' | CampaignStatus; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'draft', label: 'Drafts' },
    { id: 'scheduled', label: 'Scheduled' },
    { id: 'sent', label: 'Sent' },
];

/**
 * Campaigns (item 33 port) — one-off WhatsApp broadcasts to a segment. The list
 * is deliberately light (name, status, when); a row opens the detail route, which
 * loads the live counters and hosts send/schedule/cancel/delete. Revenue is not
 * shown: nothing attributes an order to a campaign yet (see TASKS.md), so a
 * Revenue column would always read 0.
 */
export default function Campaigns() {
    const { data, isLoading, isError } = useCampaigns();
    const metrics = useCampaignMetrics();
    const navigate = useNavigate();
    const isMobile = useIsMobile();
    const [tab, setTab] = useState(0);
    const [createOpen, setCreateOpen] = useState(false);

    const campaigns = data ?? [];

    const counts = useMemo(
        () => ({
            all: campaigns.length,
            draft: campaigns.filter((c) => c.status === 'draft').length,
            scheduled: campaigns.filter((c) => c.status === 'scheduled').length,
            sent: campaigns.filter((c) => c.status === 'sent').length,
        }),
        [campaigns],
    );

    const visible = useMemo(() => {
        const id = TABS[tab].id;
        return id === 'all' ? campaigns : campaigns.filter((c) => c.status === id);
    }, [campaigns, tab]);

    return (
        <s-page heading="Campaigns" inlineSize="large">
            <s-button slot="secondary-actions" onClick={() => setCreateOpen(true)}>
                Create campaign
            </s-button>
            <s-paragraph color="subdued">One-off WhatsApp broadcasts to a segment. For repeatable sends, use Automations.</s-paragraph>

            {/* KPI band — real numbers only (messages sent + read rate). */}
            <s-section>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                    <MetricCard
                        label="Messages sent"
                        value={metrics.data ? metrics.data.messages_sent.toLocaleString() : '—'}
                        sub={`Last ${metrics.data?.range_days ?? 30} days`}
                    />
                    <MetricCard
                        label="Read rate"
                        value={metrics.data && metrics.data.messages_sent ? `${metrics.data.read_rate}%` : '—'}
                        sub="Of delivered messages"
                    />
                </div>
            </s-section>

            <s-section>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    {TABS.map((entry, index) => (
                        <s-button key={entry.id} variant={tab === index ? 'primary' : 'tertiary'} onClick={() => setTab(index)}>
                            {`${entry.label} ${counts[entry.id as keyof typeof counts]}`}
                        </s-button>
                    ))}
                </div>

                {isLoading ? (
                    <s-spinner accessibilitylabel="Loading campaigns" />
                ) : isError ? (
                    <s-banner tone="critical" heading="Couldn’t load campaigns">
                        <s-paragraph>Please reload the page.</s-paragraph>
                    </s-banner>
                ) : campaigns.length === 0 ? (
                    <div style={{ padding: 32, textAlign: 'center' }}>
                        <s-stack direction="block" gap="small-200" alignItems="center">
                            <s-heading>No campaigns yet</s-heading>
                            <s-paragraph color="subdued">
                                Broadcast an offer or announcement to an opted-in segment over WhatsApp — high open rates, sent in a few clicks.
                            </s-paragraph>
                            <s-button variant="primary" onClick={() => setCreateOpen(true)}>
                                Create campaign
                            </s-button>
                        </s-stack>
                    </div>
                ) : visible.length === 0 ? (
                    <s-text color="subdued">No campaigns in this tab.</s-text>
                ) : isMobile ? (
                    <MobileCardList>
                        {visible.map((campaign) => {
                            const badge = statusBadge(campaign.status);
                            return (
                                <MobileCard
                                    key={campaign.id}
                                    onClick={() => navigate(`/campaigns/${campaign.id}`)}
                                    title={campaign.name}
                                    lines={[
                                        <span>
                                            <s-badge tone={badge.tone}>{badge.label}</s-badge> · {audienceLine(campaign)}
                                        </span>,
                                        campaign.updated_at ? new Date(campaign.updated_at).toLocaleDateString() : '—',
                                    ]}
                                />
                            );
                        })}
                    </MobileCardList>
                ) : (
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                            <thead>
                                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--p-color-border, #e1e1e1)' }}>
                                    <th style={th}>Campaign</th>
                                    <th style={th}>Status</th>
                                    <th style={th}>Updated</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((campaign) => (
                                    <Row key={campaign.id} campaign={campaign} onOpen={() => navigate(`/campaigns/${campaign.id}`)} />
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </s-section>

            <CreateCampaignModal
                open={createOpen}
                onClose={() => setCreateOpen(false)}
                onCreated={(campaign) => {
                    setCreateOpen(false);
                    navigate(`/campaigns/${campaign.id}`);
                }}
            />
        </s-page>
    );
}

function Row({ campaign, onOpen }: { campaign: Campaign; onOpen: () => void }) {
    const badge = statusBadge(campaign.status);
    return (
        <tr style={{ borderBottom: '1px solid var(--p-color-border, #f1f1f1)', cursor: 'pointer' }} onClick={onOpen}>
            <td style={td}>
                <div style={{ fontWeight: 600 }}>{campaign.name}</div>
                <div style={{ color: '#6d7175', fontSize: 13 }}>{audienceLine(campaign)}</div>
            </td>
            <td style={td}>
                <s-badge tone={badge.tone}>{badge.label}</s-badge>
            </td>
            <td style={{ ...td, color: '#6d7175' }}>{campaign.updated_at ? new Date(campaign.updated_at).toLocaleDateString() : '—'}</td>
        </tr>
    );
}

function MetricCard({ label, value, sub }: { label: string; value: string; sub: string }) {
    return (
        <div
            style={{
                flex: '1 1 180px',
                minWidth: 160,
                border: '1px solid var(--p-color-border, #e1e1e1)',
                borderRadius: 12,
                padding: '14px 16px',
            }}
        >
            <div style={{ color: '#6d7175', fontSize: 13 }}>{label}</div>
            <div style={{ fontSize: 26, fontWeight: 700, margin: '2px 0' }}>{value}</div>
            <div style={{ color: '#6d7175', fontSize: 12 }}>{sub}</div>
        </div>
    );
}
