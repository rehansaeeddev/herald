import { useState } from 'react';

import { percent } from './dashboard/format';
import { useAnalytics, type Analytics, type AnalyticsPoint, type AnalyticsRange } from './analytics/api';

const RANGES: { value: AnalyticsRange; label: string }[] = [
    { value: 7, label: '7 days' },
    { value: 30, label: '30 days' },
    { value: 90, label: '90 days' },
];

/**
 * Analytics (item 52 port) — a daily trend of what Herald already tracks. Every
 * number comes from GET /analytics (grouped SQL, bucketed in the shop's timezone).
 * No revenue, no click-through — those aren't tracked, so they aren't shown.
 */
export default function Analytics() {
    const [range, setRange] = useState<AnalyticsRange>(30);
    const { data, isLoading, isError } = useAnalytics(range);

    return (
        <s-page heading="Analytics" inlineSize="large">
            <s-paragraph color="subdued">How your WhatsApp activity is trending. Times are in your store’s time zone.</s-paragraph>

            <s-section>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {RANGES.map((entry) => (
                        <s-button
                            key={entry.value}
                            variant={range === entry.value ? 'primary' : 'tertiary'}
                            onClick={() => setRange(entry.value)}
                        >
                            {entry.label}
                        </s-button>
                    ))}
                </div>
            </s-section>

            {isLoading ? (
                <s-spinner accessibilitylabel="Loading analytics" />
            ) : isError ? (
                <s-banner tone="critical" heading="Couldn’t load analytics">
                    <s-paragraph>Please reload the page.</s-paragraph>
                </s-banner>
            ) : !data || !data.has_data ? (
                <EmptyState />
            ) : (
                <Report data={data} />
            )}
        </s-page>
    );
}

function Report({ data }: { data: Analytics }) {
    const t = data.totals;
    return (
        <s-stack direction="block" gap="large">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <MetricCard label="Messages sent" value={t.sent.toLocaleString()} sub={`Last ${data.range_days} days`} />
                <MetricCard label="Delivery rate" value={percent(t.delivered, t.sent) ?? '—'} sub="Delivered of sent" />
                <MetricCard label="Read rate" value={percent(t.read, t.delivered) ?? '—'} sub="Read of delivered" />
                <MetricCard label="Replies" value={t.inbound.toLocaleString()} sub={percent(t.inbound, t.sent) ? `${percent(t.inbound, t.sent)} of sent` : 'Inbound messages'} />
                <MetricCard label="Carts recovered" value={t.carts_recovered.toLocaleString()} sub="Over WhatsApp" />
            </div>

            <s-section heading="Messages sent per day">
                <DailyBars points={data.series} />
            </s-section>
        </s-stack>
    );
}

function DailyBars({ points }: { points: AnalyticsPoint[] }) {
    const values = points.map((p) => p.sent);
    const max = Math.max(1, ...values);
    const W = 720;
    const H = 170;
    const pad = 24;
    const plotH = H - pad * 2;
    const plotW = W - pad * 2;
    const bw = plotW / points.length;
    const first = points[0]?.date ?? '';
    const last = points[points.length - 1]?.date ?? '';

    return (
        <div style={{ overflowX: 'auto' }}>
            <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Messages sent per day" style={{ maxWidth: '100%', display: 'block' }}>
                {/* y max gridline + label */}
                <line x1={pad} y1={pad} x2={W - pad} y2={pad} stroke="var(--p-color-border, #eee)" strokeDasharray="3 3" />
                <text x={pad} y={pad - 6} fontSize="11" fill="#6d7175">{max.toLocaleString()}</text>

                {points.map((p, i) => {
                    const h = (p.sent / max) * plotH;
                    const x = pad + i * bw;
                    const y = pad + plotH - h;
                    return (
                        <rect key={p.date} x={x + bw * 0.15} y={y} width={Math.max(bw * 0.7, 0.5)} height={h} rx={bw > 8 ? 1.5 : 0} fill="var(--p-color-bg-fill-brand, #008060)">
                            <title>{`${p.date}: ${p.sent.toLocaleString()} sent`}</title>
                        </rect>
                    );
                })}

                <line x1={pad} y1={pad + plotH} x2={W - pad} y2={pad + plotH} stroke="var(--p-color-border, #e1e1e1)" />
                <text x={pad} y={H - 6} fontSize="11" fill="#6d7175">{first}</text>
                <text x={W - pad} y={H - 6} fontSize="11" fill="#6d7175" textAnchor="end">{last}</text>
            </svg>
        </div>
    );
}

function EmptyState() {
    return (
        <s-section>
            <div style={{ padding: 32, textAlign: 'center' }}>
                <s-stack direction="block" gap="small-200" alignItems="center">
                    <s-heading>No activity yet</s-heading>
                    <s-paragraph color="subdued">
                        Once Herald starts sending and receiving messages, your trends appear here.
                    </s-paragraph>
                </s-stack>
            </div>
        </s-section>
    );
}

function MetricCard({ label, value, sub }: { label: string; value: string; sub: string }) {
    return (
        <div style={{ flex: '1 1 160px', minWidth: 150, border: '1px solid var(--p-color-border, #e1e1e1)', borderRadius: 12, padding: '14px 16px' }}>
            <div style={{ color: '#6d7175', fontSize: 13 }}>{label}</div>
            <div style={{ fontSize: 26, fontWeight: 700, margin: '2px 0' }}>{value}</div>
            <div style={{ color: '#6d7175', fontSize: 12 }}>{sub}</div>
        </div>
    );
}
