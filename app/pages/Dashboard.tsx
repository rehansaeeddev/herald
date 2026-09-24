import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';

import { Dot } from '../components/Dot';
import { setupComplete, useSetupStatus } from '../lib/hooks/useSetupStatus';
import {
    useDashboardMetrics,
    useHealth,
    useOverview,
    useRecentActivity,
    type ConnectionState,
    type HealthRow,
    type Metrics,
} from './dashboard/api';
import { TestMessageModal } from './dashboard/TestMessageModal';
import { count, percent, relTime } from './dashboard/format';

const tilesGrid: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 };
const cardsGrid: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 };
const halfGrid: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 };

/**
 * Dashboard (item 3 port). Three independent queries drive it so it renders
 * progressively — the header, checklist and tiles paint as overview + metrics
 * land; the Health card fills in from its own call. Every value is real: the
 * health rows in particular come from the backend's stored signals, never the
 * hardcoded "Active"/"0 backlog" the original faked.
 */
export default function Dashboard() {
    const [testOpen, setTestOpen] = useState(false);
    const queryClient = useQueryClient();
    const overview = useOverview();
    const metrics = useDashboardMetrics();
    const health = useHealth();
    const activity = useRecentActivity();
    const setup = useSetupStatus();

    const data = overview.data;
    const connection = data?.connection.state ?? 'none';
    const phone = data?.connection.phone ?? null;
    const automationsActive = data?.automations.active ?? 0;
    const topAutomations = data?.automations.top ?? [];

    // The onboarding nudge respects the persisted skip and stops once all three
    // steps are done — the original re-offered it on every load.
    const testSent = setup.data?.test_sent ?? false;
    const setupDismissed = setup.data?.dismissed_at != null;
    const setupDone = setupComplete(setup.data);
    const showOnboarding = !setup.isLoading && !setupDismissed && !setupDone;

    const stats = deriveStats(metrics.data);
    // The original titled the page "{greeting}, {shopName}" (e.g. "Good afternoon,
    // acme"); the backend returns the two halves separately, composed here.
    const heading = data ? `${data.greeting}, ${data.shop_name}` : 'Dashboard';

    return (
        <s-page heading={heading}>
            {/* The original fired a fake "Test message queued for delivery." toast —
                nothing was sent. This opens a real send modal instead. */}
            <s-button slot="secondary-actions" onClick={() => setTestOpen(true)}>
                Send test message
            </s-button>
            {!setupDone ? (
                <s-button slot="secondary-actions" href="/app/wizard">
                    Setup wizard
                </s-button>
            ) : null}

            <s-paragraph color="subdued">
                What&apos;s moving on {data?.shop_domain ?? 'your store'} — last 7 days.
            </s-paragraph>

            <s-stack direction="block" gap="large">
                <ConnectionBanner state={connection} phone={phone} loading={overview.isLoading} />

                {showOnboarding ? (
                    <s-section>
                        <s-stack direction="block" gap="base">
                            <SectionHeading title="Get Herald ready" subtitle="Quick wins to hit before your first live send." />
                            <s-stack direction="block" gap="small">
                                <SetupStep
                                    label="Connect WhatsApp Business"
                                    detail={
                                        connection === 'connected'
                                            ? `Connected as ${phone ?? 'your number'}.`
                                            : 'Link your WhatsApp Business API account.'
                                    }
                                    done={connection === 'connected'}
                                    actionLabel={connection === 'connected' ? 'Manage' : 'Connect'}
                                    actionHref="/app/connection"
                                />
                                <SetupStep
                                    label="Enable revenue automations"
                                    detail={
                                        automationsActive > 0
                                            ? `${automationsActive} live.`
                                            : 'Send order confirmations, shipping updates and recovery.'
                                    }
                                    done={automationsActive > 0}
                                    actionLabel={automationsActive > 0 ? 'View automations' : 'Enable'}
                                    actionHref="/app/automations"
                                />
                                <SetupStep
                                    label="Send yourself a test"
                                    detail={
                                        testSent
                                            ? 'Test delivered — the pipeline works end to end.'
                                            : 'Confirm Meta → Herald → your phone in one send.'
                                    }
                                    done={testSent}
                                    actionLabel={testSent ? 'Send again' : 'Send test'}
                                    onAction={() => setTestOpen(true)}
                                />
                            </s-stack>
                        </s-stack>
                    </s-section>
                ) : null}

                <div style={tilesGrid}>
                    <StatTile label="Messages sent" value={stats.messagesSent} hint={stats.messagesSent ? 'last 7 days' : 'No data yet'} />
                    <StatTile label="Delivery rate" value={stats.deliveryRate} hint={stats.deliveryRate ? 'delivered + read' : 'No data yet'} />
                    <StatTile label="Reply rate" value={stats.replyRate} hint={stats.replyRate ? 'inbound vs sent' : 'No data yet'} />
                    <StatTile label="Open conversations" value={stats.openConversations} hint={stats.openConversations ? 'in the inbox' : 'No data yet'} to="/inbox" />
                </div>

                <div style={cardsGrid}>
                    <ChannelCard
                        title="WhatsApp"
                        status={connection === 'connected' ? 'Connected' : 'Not connected'}
                        statusTone={connection === 'connected' ? 'success' : 'attention'}
                        value={stats.messagesSentRaw}
                        caption="messages sent"
                        linkLabel="Open inbox"
                        linkHref="/app/inbox"
                    />
                    <ChannelCard
                        title="Automations"
                        status={`${automationsActive} active`}
                        statusTone={automationsActive > 0 ? 'success' : 'attention'}
                        value={automationsActive}
                        caption="active automations"
                        linkLabel="View automations"
                        linkHref="/app/automations"
                    />
                </div>

                <s-section>
                    <s-stack direction="block" gap="base">
                        <SectionHeading
                            title="Recent activity"
                            subtitle="Latest sends, replies and system events"
                            action={
                                <s-button variant="tertiary" href="/app/activity">
                                    View all
                                </s-button>
                            }
                        />
                        <RecentActivity
                            items={activity.data ?? []}
                            loading={activity.isLoading}
                            error={activity.isError}
                        />
                    </s-stack>
                </s-section>

                <div style={halfGrid}>
                    <s-section>
                        <s-stack direction="block" gap="base">
                            <SectionHeading
                                title="Top automations"
                                subtitle="By sends this week"
                                action={
                                    <s-button variant="tertiary" href="/app/automations">
                                        Manage
                                    </s-button>
                                }
                            />
                            <TopAutomations items={topAutomations} loading={overview.isLoading} />
                        </s-stack>
                    </s-section>

                    <s-section>
                        <s-stack direction="block" gap="base">
                            <SectionHeading title="Health" subtitle="Meta &amp; Shopify · live" />
                            <HealthCard rows={health.data ?? []} loading={health.isLoading} error={health.isError} />
                        </s-stack>
                    </s-section>
                </div>
            </s-stack>

            <TestMessageModal
                open={testOpen}
                connected={connection === 'connected'}
                onClose={() => {
                    setTestOpen(false);
                    // A successful test wrote the connection_test_send event — refresh
                    // the onboarding status so the "Send yourself a test" step updates.
                    queryClient.invalidateQueries({ queryKey: ['setup'] });
                }}
            />
        </s-page>
    );
}

/**
 * Derive the four tiles from the raw status buckets. "Messages sent" counts
 * messages that actually left the queue (sent + delivered + read + failed), not
 * rows still queued — a small, deliberate correction over the original, which
 * counted every outbound row including not-yet-sent ones.
 */
function deriveStats(metrics?: Metrics) {
    if (!metrics) {
        return { messagesSent: null, messagesSentRaw: 0, deliveryRate: null, replyRate: null, openConversations: null };
    }
    const m = metrics.messages;
    const totalSent = m.sent + m.delivered + m.read + m.failed;
    const delivered = m.delivered + m.read;

    return {
        messagesSent: count(totalSent),
        messagesSentRaw: totalSent,
        deliveryRate: percent(delivered, totalSent),
        replyRate: percent(m.inbound, totalSent),
        openConversations: count(metrics.conversations.open),
    };
}

function SectionHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
    return (
        <s-stack direction="inline" justifyContent="space-between" alignItems="start" gap="base">
            <s-stack direction="block" gap="small-400">
                <s-heading>{title}</s-heading>
                {subtitle ? <s-text color="subdued">{subtitle}</s-text> : null}
            </s-stack>
            {action ?? null}
        </s-stack>
    );
}

function ConnectionBanner({ state, phone, loading }: { state: ConnectionState; phone: string | null; loading: boolean }) {
    if (loading) {
        return (
            <s-section>
                <s-spinner accessibilitylabel="Loading connection status" />
            </s-section>
        );
    }

    if (state === 'connected') {
        return (
            <s-section>
                <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                    <s-stack direction="inline" alignItems="center" gap="small-200">
                        <s-icon type="check-circle" tone="success" />
                        <s-stack direction="block" gap="small-500">
                            <s-heading>{`WhatsApp connected${phone ? ` · ${phone}` : ''}`}</s-heading>
                            <s-text color="subdued">
                                Order confirmations and shipping updates are live. Reply-rate below is a 7-day rolling average.
                            </s-text>
                        </s-stack>
                    </s-stack>
                    <s-button href="/app/settings">Open settings</s-button>
                </s-stack>
            </s-section>
        );
    }

    if (state === 'disconnected') {
        return (
            <s-section>
                <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                    <s-stack direction="inline" alignItems="center" gap="small-200">
                        <s-icon type="alert-triangle" tone="critical" />
                        <s-text>
                            <s-text color="critical" fontWeight="bold">WhatsApp disconnected.</s-text> Your API connection was
                            interrupted. Messaging is paused.
                        </s-text>
                    </s-stack>
                    <s-button variant="primary" href="/app/connection">Reconnect</s-button>
                </s-stack>
            </s-section>
        );
    }

    return (
        <s-section>
            <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                <s-stack direction="inline" alignItems="center" gap="small-200">
                    <Dot tone="attention" />
                    <s-text>WhatsApp not yet connected.</s-text>
                </s-stack>
                <s-button variant="primary" href="/app/connection">Connect now</s-button>
            </s-stack>
        </s-section>
    );
}

function SetupStep({
    label,
    detail,
    done,
    actionLabel,
    actionHref,
    onAction,
}: {
    label: string;
    detail: string;
    done: boolean;
    actionLabel: string;
    actionHref?: string;
    onAction?: () => void;
}) {
    return (
        <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
            <s-stack direction="inline" alignItems="center" gap="small">
                <s-badge tone={done ? 'success' : undefined}>{done ? 'Done' : 'Pending'}</s-badge>
                <s-stack direction="block" gap="small-500">
                    <s-text fontWeight="bold">{label}</s-text>
                    <s-text color="subdued">{detail}</s-text>
                </s-stack>
            </s-stack>
            {actionHref ? (
                <s-button variant={done ? 'tertiary' : 'primary'} href={actionHref}>
                    {actionLabel}
                </s-button>
            ) : (
                <s-button variant={done ? 'tertiary' : 'primary'} onClick={onAction}>
                    {actionLabel}
                </s-button>
            )}
        </s-stack>
    );
}

function StatTile({ label, value, hint, to }: { label: string; value: string | null; hint: string; to?: string }) {
    const tile = (
        <s-box border="base" borderRadius="base" padding="base">
            <s-stack direction="block" gap="small-300">
                <s-text color="subdued">{label}</s-text>
                <s-heading>{value ?? '—'}</s-heading>
                <s-text color="subdued">{hint}</s-text>
            </s-stack>
        </s-box>
    );
    return to ? (
        <Link to={to} style={{ textDecoration: 'none', color: 'inherit' }}>
            {tile}
        </Link>
    ) : (
        tile
    );
}

function ChannelCard({
    title,
    status,
    statusTone,
    value,
    caption,
    linkLabel,
    linkHref,
}: {
    title: string;
    status: string;
    statusTone: 'success' | 'attention';
    value: number;
    caption: string;
    linkLabel: string;
    linkHref: string;
}) {
    return (
        <s-section>
            <s-stack direction="block" gap="small">
                <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                    <s-heading>{title}</s-heading>
                    <s-badge tone={statusTone}>{status}</s-badge>
                </s-stack>
                <s-heading>{value ? value.toLocaleString() : '—'}</s-heading>
                <s-text color="subdued">{caption}</s-text>
                <div>
                    <s-button variant="tertiary" href={linkHref}>
                        {linkLabel}
                    </s-button>
                </div>
            </s-stack>
        </s-section>
    );
}

function RecentActivity({ items, loading, error }: { items: Array<{ id: string; tone: string; text: string; created_at: string }>; loading: boolean; error: boolean }) {
    if (loading) {
        return <s-spinner accessibilitylabel="Loading activity" />;
    }
    if (error) {
        return <s-text color="subdued">Couldn&apos;t load recent activity.</s-text>;
    }
    if (items.length === 0) {
        return (
            <s-box padding="large">
                <s-stack direction="block" gap="small-300" alignItems="center">
                    <s-text fontWeight="bold">No activity yet</s-text>
                    <s-text color="subdued">Activity will appear here once Herald is live.</s-text>
                </s-stack>
            </s-box>
        );
    }
    return (
        <s-stack direction="block" gap="small-200">
            {items.map((item) => (
                <s-stack key={item.id} direction="inline" justifyContent="space-between" alignItems="center" gap="small">
                    <s-stack direction="inline" alignItems="center" gap="small-200">
                        <Dot tone={item.tone} />
                        <s-text>{item.text}</s-text>
                    </s-stack>
                    <s-text color="subdued">{relTime(item.created_at)}</s-text>
                </s-stack>
            ))}
        </s-stack>
    );
}

function TopAutomations({ items, loading }: { items: Array<{ id: string; name: string; sends: number }>; loading: boolean }) {
    if (loading) {
        return <s-spinner accessibilitylabel="Loading automations" />;
    }
    if (items.length === 0) {
        return (
            <s-box padding="large">
                <s-stack direction="block" gap="small-300" alignItems="center">
                    <s-text color="subdued">No automations yet.</s-text>
                    <s-button variant="tertiary" href="/app/automations">Create your first</s-button>
                </s-stack>
            </s-box>
        );
    }
    // No web-component DataTable — a two-column list with a header row is the
    // faithful equivalent for "Automation / Sends".
    return (
        <s-stack direction="block" gap="small-300">
            <s-stack direction="inline" justifyContent="space-between" gap="base">
                <s-text color="subdued">Automation</s-text>
                <s-text color="subdued">Sends</s-text>
            </s-stack>
            <s-divider />
            {items.map((item) => (
                <s-stack key={item.id} direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                    <s-text>{item.name}</s-text>
                    <s-text>{item.sends.toLocaleString()}</s-text>
                </s-stack>
            ))}
        </s-stack>
    );
}

function HealthCard({ rows, loading, error }: { rows: HealthRow[]; loading: boolean; error: boolean }) {
    if (loading) {
        return (
            <s-stack direction="inline" alignItems="center" gap="small-200">
                <s-spinner accessibilitylabel="Checking health" />
                <s-text color="subdued">Checking…</s-text>
            </s-stack>
        );
    }
    if (error) {
        return <s-text color="subdued">Couldn&apos;t load health.</s-text>;
    }
    return (
        <s-stack direction="block" gap="small-200">
            {rows.map((row) => (
                <s-stack key={row.key} direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                    <s-stack direction="inline" alignItems="center" gap="small-200">
                        <Dot tone={row.tone} />
                        <s-text>{row.label}</s-text>
                    </s-stack>
                    <s-text color="subdued">{row.value}</s-text>
                </s-stack>
            ))}
        </s-stack>
    );
}
