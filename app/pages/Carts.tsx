import { useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { ApiError } from '../lib/api';
import { formatMoney } from '../lib/money';
import { toastError, toastSuccess } from '../lib/toast';
import { relTime } from './dashboard/format';
import {
    useBackfill,
    useCheckouts,
    useCodOrders,
    useCommerceMetrics,
    useOrders,
    type Checkout,
    type Order,
} from './carts/api';
import { checkoutName, codBadge, itemsSummary, orderName, orderNumber, recoveredCaption, whatsappBadge } from './carts/format';
import { SendRecoveryModal, type SendTarget } from './carts/SendRecoveryModal';
import { MobileCard, MobileCardList } from '../components/MobileCard';
import { useIsMobile } from '../lib/responsive';

const th: CSSProperties = { padding: '8px 10px', fontWeight: 600, whiteSpace: 'nowrap' };
const td: CSSProperties = { padding: '10px', verticalAlign: 'top' };
const subdued: CSSProperties = { color: '#6d7175', fontSize: 13 };

/**
 * Carts & orders (item 36 port) — recover abandoned checkouts and confirm COD
 * orders over WhatsApp. Every number is real, from the /commerce read API: the
 * original's dummy `recovered` row fields and its no-op search bar are gone, and
 * the recovery-rate caption now matches the math (carts WITH a phone, 3-day
 * window). The three tables are cursor-paginated ("Load more").
 */
export default function Carts() {
    const navigate = useNavigate();
    const metrics = useCommerceMetrics();
    const backfill = useBackfill();

    const checkouts = useCheckouts();
    const orders = useOrders();
    const cod = useCodOrders();

    const [tab, setTab] = useState(0);
    const [sendTarget, setSendTarget] = useState<SendTarget | null>(null);

    const m = metrics.data;
    const counts = m?.counts;

    async function sync() {
        try {
            await backfill.mutateAsync();
            toastSuccess('Sync started — your carts and orders will appear here shortly.');
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t start the sync.');
        }
    }

    const TABS = [
        { label: 'Abandoned checkouts', count: counts?.abandoned },
        { label: 'Orders', count: counts?.orders },
        { label: 'Cash on delivery', count: counts?.cod },
    ];

    return (
        <s-page heading="Carts & orders" inlineSize="large">
            <s-button slot="secondary-actions" onClick={sync} loading={backfill.isPending || undefined}>
                Sync from Shopify
            </s-button>
            <s-button slot="secondary-actions" onClick={() => navigate('/automations')}>
                Automations
            </s-button>

            <s-paragraph color="subdued">Recover abandoned checkouts and confirm orders over WhatsApp.</s-paragraph>

            {/* Headline numbers — all real, from /commerce/metrics. */}
            <s-section>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                    <MetricCard
                        label="Recovered revenue"
                        value={m ? formatMoney(m.recovered_revenue_cents, m.currency) : '—'}
                        sub={m ? recoveredCaption(m.recovered_count, m.window_days) : ' '}
                    />
                    <MetricCard
                        label="Recovery rate"
                        value={m ? `${m.recovery_rate}%` : '—'}
                        sub="Of carts with a phone number"
                    />
                    <MetricCard
                        label="COD confirmation rate"
                        value={m ? `${m.cod_confirmation_rate}%` : '—'}
                        sub={m ? `${m.cod_waiting} waiting for a reply` : ' '}
                    />
                    <MetricCard
                        label="Missing phone number"
                        value={m ? String(m.missing_phone) : '—'}
                        sub="Make phone required at checkout"
                    />
                </div>
            </s-section>

            <s-section>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
                    {TABS.map((entry, index) => (
                        <s-button key={entry.label} variant={tab === index ? 'primary' : 'tertiary'} onClick={() => setTab(index)}>
                            {entry.count === undefined ? entry.label : `${entry.label} ${entry.count}`}
                        </s-button>
                    ))}
                </div>

                {tab === 0 ? (
                    <AbandonedTable query={checkouts} onMessage={setSendTarget} />
                ) : tab === 1 ? (
                    <OrdersTable query={orders} cod={false} />
                ) : (
                    <OrdersTable query={cod} cod onConfirm={setSendTarget} />
                )}
            </s-section>

            <SendRecoveryModal target={sendTarget} onClose={() => setSendTarget(null)} />
        </s-page>
    );
}

/** Shared list-state rendering for the three tables. */
type InfiniteLike<T> = {
    data?: { pages: { data: T[] }[] };
    isLoading: boolean;
    isError: boolean;
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => void;
};

function rowsOf<T>(query: InfiniteLike<T>): T[] {
    return query.data?.pages.flatMap((page) => page.data) ?? [];
}

function ListState({
    query,
    empty,
    children,
}: {
    query: InfiniteLike<unknown>;
    empty: { heading: string; body: string };
    children: ReactNode;
}) {
    if (query.isLoading) return <s-spinner accessibilitylabel="Loading" />;
    if (query.isError) {
        return (
            <s-banner tone="critical" heading="Couldn’t load this list">
                <s-paragraph>Please reload the page.</s-paragraph>
            </s-banner>
        );
    }
    if (rowsOf(query).length === 0) {
        return (
            <div style={{ padding: 32, textAlign: 'center' }}>
                <s-stack direction="block" gap="small-200" alignItems="center">
                    <s-heading>{empty.heading}</s-heading>
                    <s-paragraph color="subdued">{empty.body}</s-paragraph>
                </s-stack>
            </div>
        );
    }
    return <>{children}</>;
}

function LoadMore({ query }: { query: InfiniteLike<unknown> }) {
    if (!query.hasNextPage) return null;
    return (
        <div style={{ marginTop: 12, textAlign: 'center' }}>
            <s-button variant="tertiary" onClick={() => query.fetchNextPage()} loading={query.isFetchingNextPage || undefined}>
                Load more
            </s-button>
        </div>
    );
}

function AbandonedTable({ query, onMessage }: { query: InfiniteLike<Checkout>; onMessage: (target: SendTarget) => void }) {
    const rows = rowsOf(query);
    const isMobile = useIsMobile();
    return (
        <ListState
            query={query}
            empty={{
                heading: 'No abandoned checkouts',
                body: 'When a shopper starts checkout and doesn’t finish, it shows here so you can win the sale back over WhatsApp.',
            }}
        >
            {isMobile ? (
                <MobileCardList>
                    {rows.map((c) => {
                        const badge = whatsappBadge(c);
                        const items = itemsSummary(c.line_items);
                        return (
                            <MobileCard
                                key={c.id}
                                title={checkoutName(c)}
                                lines={[
                                    <span>
                                        {c.phone ?? 'No phone number'} · <s-badge tone={badge.tone}>{badge.label}</s-badge>
                                    </span>,
                                    `${items.text} · ${formatMoney(c.total_cents, c.currency)} · ${c.abandoned_at ? relTime(c.abandoned_at) : '—'}`,
                                ]}
                                trailing={
                                    <s-button
                                        variant="secondary"
                                        disabled={!c.wa_id || undefined}
                                        onClick={() =>
                                            onMessage({
                                                id: c.id,
                                                name: checkoutName(c),
                                                subtitle: [c.phone, items.text].filter(Boolean).join(' · '),
                                                kind: 'recovery',
                                            })
                                        }
                                    >
                                        {c.contacted ? 'Message again' : 'Message'}
                                    </s-button>
                                }
                            />
                        );
                    })}
                </MobileCardList>
            ) : (
            <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                    <thead>
                        <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--p-color-border, #e1e1e1)' }}>
                            <th style={th}>Customer</th>
                            <th style={th}>WhatsApp</th>
                            <th style={th}>Cart</th>
                            <th style={{ ...th, textAlign: 'right' }}>Value</th>
                            <th style={th}>Abandoned</th>
                            <th style={th} aria-label="Actions" />
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((c) => {
                            const badge = whatsappBadge(c);
                            const items = itemsSummary(c.line_items);
                            return (
                                <tr key={c.id} style={{ borderBottom: '1px solid var(--p-color-border, #f1f1f1)' }}>
                                    <td style={td}>
                                        <div style={{ fontWeight: 600 }}>{checkoutName(c)}</div>
                                        <div style={subdued}>{c.phone ?? 'No phone number'}</div>
                                    </td>
                                    <td style={td}>
                                        <s-badge tone={badge.tone}>{badge.label}</s-badge>
                                    </td>
                                    <td style={td}>{items.text}</td>
                                    <td style={{ ...td, textAlign: 'right' }}>{formatMoney(c.total_cents, c.currency)}</td>
                                    <td style={{ ...td, ...subdued }}>{c.abandoned_at ? relTime(c.abandoned_at) : '—'}</td>
                                    <td style={{ ...td, textAlign: 'right' }}>
                                        <s-button
                                            variant="secondary"
                                            disabled={!c.wa_id || undefined}
                                            onClick={() =>
                                                onMessage({
                                                    id: c.id,
                                                    name: checkoutName(c),
                                                    subtitle: [c.phone, items.text].filter(Boolean).join(' · '),
                                                    kind: 'recovery',
                                                })
                                            }
                                        >
                                            {c.contacted ? 'Message again' : 'Message'}
                                        </s-button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            )}
            <LoadMore query={query} />
        </ListState>
    );
}

function OrdersTable({
    query,
    cod,
    onConfirm,
}: {
    query: InfiniteLike<Order>;
    cod: boolean;
    onConfirm?: (target: SendTarget) => void;
}) {
    const rows = rowsOf(query);
    const isMobile = useIsMobile();
    return (
        <ListState
            query={query}
            empty={{
                heading: cod ? 'No cash-on-delivery orders' : 'No orders yet',
                body: cod
                    ? 'COD orders appear here so you can confirm them over WhatsApp before shipping.'
                    : 'Orders sync here from Shopify so you can send updates over WhatsApp.',
            }}
        >
            {isMobile ? (
                <MobileCardList>
                    {rows.map((o) => {
                        const badge = codBadge(o.cod_status);
                        return (
                            <MobileCard
                                key={o.id}
                                title={orderName(o)}
                                lines={[
                                    `${orderNumber(o)} · ${formatMoney(o.total_cents, o.currency)}`,
                                    <span>
                                        {cod ? <s-badge tone={badge.tone}>{badge.label}</s-badge> : o.financial_status ?? '—'} · {o.fulfillment_status ?? 'Unfulfilled'}
                                    </span>,
                                ]}
                                trailing={
                                    cod ? (
                                        <s-button
                                            variant="secondary"
                                            disabled={!o.wa_id || o.cod_status === 'confirmed' || undefined}
                                            onClick={() =>
                                                onConfirm?.({
                                                    id: o.id,
                                                    name: orderName(o),
                                                    subtitle: [o.phone, orderNumber(o)].filter(Boolean).join(' · '),
                                                    kind: 'cod',
                                                })
                                            }
                                        >
                                            {o.cod_status === 'pending' ? 'Resend' : 'Request confirmation'}
                                        </s-button>
                                    ) : undefined
                                }
                            />
                        );
                    })}
                </MobileCardList>
            ) : (
            <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                    <thead>
                        <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--p-color-border, #e1e1e1)' }}>
                            <th style={th}>Customer</th>
                            <th style={th}>Order</th>
                            <th style={th}>{cod ? 'COD status' : 'Payment'}</th>
                            <th style={th}>Fulfillment</th>
                            <th style={{ ...th, textAlign: 'right' }}>Value</th>
                            <th style={th}>Processed</th>
                            {cod ? <th style={th} aria-label="Actions" /> : null}
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((o) => {
                            const badge = codBadge(o.cod_status);
                            return (
                                <tr key={o.id} style={{ borderBottom: '1px solid var(--p-color-border, #f1f1f1)' }}>
                                    <td style={td}>
                                        <div style={{ fontWeight: 600 }}>{orderName(o)}</div>
                                        <div style={subdued}>{o.phone ?? '—'}</div>
                                    </td>
                                    <td style={td}>{orderNumber(o)}</td>
                                    <td style={td}>
                                        {cod ? <s-badge tone={badge.tone}>{badge.label}</s-badge> : (o.financial_status ?? '—')}
                                    </td>
                                    <td style={td}>{o.fulfillment_status ?? 'Unfulfilled'}</td>
                                    <td style={{ ...td, textAlign: 'right' }}>{formatMoney(o.total_cents, o.currency)}</td>
                                    <td style={{ ...td, ...subdued }}>{o.processed_at ? relTime(o.processed_at) : '—'}</td>
                                    {cod ? (
                                        <td style={{ ...td, textAlign: 'right' }}>
                                            <s-button
                                                variant="secondary"
                                                disabled={!o.wa_id || o.cod_status === 'confirmed' || undefined}
                                                onClick={() =>
                                                    onConfirm?.({
                                                        id: o.id,
                                                        name: orderName(o),
                                                        subtitle: [o.phone, orderNumber(o)].filter(Boolean).join(' · '),
                                                        kind: 'cod',
                                                    })
                                                }
                                            >
                                                {o.cod_status === 'pending' ? 'Resend' : 'Request confirmation'}
                                            </s-button>
                                        </td>
                                    ) : null}
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            )}
            <LoadMore query={query} />
        </ListState>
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
