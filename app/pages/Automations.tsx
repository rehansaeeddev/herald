import { useMemo, useState, type CSSProperties } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';

import { activateAutomation, pauseAutomation, type Automation } from '../lib/endpoints/automations';
import { ApiError } from '../lib/api';
import { toastError, toastSuccess } from '../lib/toast';
import { useAutomations } from './automations/api';
import { CreateAutomationModal } from './automations/CreateAutomationModal';
import { delayLabel, rateLabel, statusBadge, statusRank, triggerLabel } from './automations/format';
import { MobileCard, MobileCardList } from '../components/MobileCard';
import { useIsMobile } from '../lib/responsive';

const th: CSSProperties = { padding: '8px 10px', fontWeight: 600, whiteSpace: 'nowrap' };
const td: CSSProperties = { padding: '10px', verticalAlign: 'top' };

/** True once an automation has a sendable step (a step or a config template). */
function isConfigured(a: Automation): boolean {
    return a.steps.some((s) => s.template_name) || Boolean(a.config?.templateName);
}

/**
 * Automations (item 31 port) — repeatable, trigger-based WhatsApp sequences. The
 * list shows real funnel counters (Sent / Delivered / Read from the messages the
 * sends produced); Revenue and Clicked are gone (no attribution, no link
 * tracking). An automation stuck on a trigger the backend can't fire yet shows
 * "Trigger not available yet" and is fixed in the builder.
 */
export default function Automations() {
    const { data, isLoading, isError } = useAutomations();
    const navigate = useNavigate();
    const isMobile = useIsMobile();
    const queryClient = useQueryClient();
    const [createOpen, setCreateOpen] = useState(false);

    const toggle = useMutation({
        mutationFn: ({ id, on }: { id: number; on: boolean }) => (on ? activateAutomation(String(id)) : pauseAutomation(String(id))),
        onSuccess: (a) => {
            queryClient.invalidateQueries({ queryKey: ['automations'] });
            toastSuccess(a.status === 'active' ? `${a.name} is live.` : `${a.name} is off.`);
        },
        onError: (error) => toastError(error instanceof ApiError ? error.message : 'Couldn’t change the automation.'),
    });

    const automations = data?.automations ?? [];
    const metrics = data?.metrics;

    const sorted = useMemo(
        () => [...automations].sort((a, b) => statusRank(a.status) - statusRank(b.status)),
        [automations],
    );

    return (
        <s-page heading="Automations" inlineSize="large">
            <s-button slot="secondary-actions" onClick={() => setCreateOpen(true)}>
                Create automation
            </s-button>
            <s-paragraph color="subdued">Repeatable WhatsApp sequences that send when something happens — an order, a fulfilment, an abandoned cart.</s-paragraph>

            <s-section>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                    <MetricCard label="Messages sent" value={metrics && metrics.messages_sent ? metrics.messages_sent.toLocaleString() : '—'} sub="From automations" />
                    <MetricCard label="Read rate" value={metrics && metrics.messages_sent ? `${metrics.read_rate}%` : '—'} sub="Of delivered messages" />
                    <MetricCard label="Running now" value={metrics ? `${metrics.active_count} of ${metrics.total_count}` : '—'} sub="Active automations" />
                </div>
            </s-section>

            <s-section>
                {isLoading ? (
                    <s-spinner accessibilitylabel="Loading automations" />
                ) : isError ? (
                    <s-banner tone="critical" heading="Couldn’t load automations">
                        <s-paragraph>Please reload the page.</s-paragraph>
                    </s-banner>
                ) : automations.length === 0 ? (
                    <div style={{ padding: 32, textAlign: 'center' }}>
                        <s-stack direction="block" gap="small-200" alignItems="center">
                            <s-heading>No automations yet</s-heading>
                            <s-paragraph color="subdued">Send order confirmations, fulfilment updates and cart reminders automatically over WhatsApp.</s-paragraph>
                            <s-button variant="primary" onClick={() => setCreateOpen(true)}>Create automation</s-button>
                        </s-stack>
                    </div>
                ) : isMobile ? (
                    <MobileCardList>
                        {sorted.map((a) => (
                            <Row
                                key={a.id}
                                mobile
                                automation={a}
                                busy={toggle.isPending}
                                onOpen={() => navigate(`/automations/${a.id}`)}
                                onToggle={(on) => toggle.mutate({ id: a.id, on })}
                            />
                        ))}
                    </MobileCardList>
                ) : (
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                            <thead>
                                <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--p-color-border, #e1e1e1)' }}>
                                    <th style={th}>Automation</th>
                                    <th style={th}>Status</th>
                                    <th style={{ ...th, textAlign: 'right' }}>Sent</th>
                                    <th style={{ ...th, textAlign: 'right' }}>Delivered</th>
                                    <th style={{ ...th, textAlign: 'right' }}>Read</th>
                                    <th style={th} aria-label="Actions" />
                                </tr>
                            </thead>
                            <tbody>
                                {sorted.map((a) => (
                                    <Row key={a.id} automation={a} busy={toggle.isPending} onOpen={() => navigate(`/automations/${a.id}`)} onToggle={(on) => toggle.mutate({ id: a.id, on })} />
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </s-section>

            <CreateAutomationModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={(a) => { setCreateOpen(false); navigate(`/automations/${a.id}`); }} />
        </s-page>
    );
}

function Row({ automation, busy, onOpen, onToggle, mobile }: { automation: Automation; busy: boolean; onOpen: () => void; onToggle: (on: boolean) => void; mobile?: boolean }) {
    const badge = statusBadge(automation);
    const configured = isConfigured(automation);
    const steps = automation.steps.length || (automation.config?.templateName ? 1 : 0);
    const firstDelay = automation.steps[0]?.delay_minutes ?? (automation.config?.delayMinutes as number | undefined) ?? 0;
    const meta = `${triggerLabel(automation.trigger)} · ${steps} step${steps === 1 ? '' : 's'}${steps ? ` · ${delayLabel(firstDelay)}` : ''}`;
    const sent = automation.sent_count ? automation.sent_count.toLocaleString() : '—';
    const delivered = automation.sent_count ? rateLabel(automation.delivered_count, automation.sent_count) : '—';
    const read = automation.delivered_count ? rateLabel(automation.read_count, automation.delivered_count) : '—';

    const action = !automation.trigger_supported ? (
        <s-button variant="tertiary" onClick={onOpen}>Fix</s-button>
    ) : !configured ? (
        <s-button variant="tertiary" onClick={onOpen}>Set up</s-button>
    ) : automation.status === 'active' ? (
        <s-button variant="tertiary" loading={busy || undefined} onClick={() => onToggle(false)}>Turn off</s-button>
    ) : (
        <s-button variant="tertiary" loading={busy || undefined} onClick={() => onToggle(true)}>Turn on</s-button>
    );

    if (mobile) {
        return (
            <MobileCard
                onClick={onOpen}
                title={automation.name}
                lines={[
                    <span><s-badge tone={badge.tone}>{badge.label}</s-badge> · {meta}</span>,
                    `Sent ${sent} · Delivered ${delivered} · Read ${read}`,
                ]}
                trailing={action}
            />
        );
    }

    return (
        <tr style={{ borderBottom: '1px solid var(--p-color-border, #f1f1f1)' }}>
            <td style={{ ...td, cursor: 'pointer' }} onClick={onOpen}>
                <div style={{ fontWeight: 600 }}>{automation.name}</div>
                <div style={{ color: '#6d7175', fontSize: 13 }}>{meta}</div>
            </td>
            <td style={td}><s-badge tone={badge.tone}>{badge.label}</s-badge></td>
            <td style={{ ...td, textAlign: 'right' }}>{sent}</td>
            <td style={{ ...td, textAlign: 'right', color: '#6d7175' }}>{delivered}</td>
            <td style={{ ...td, textAlign: 'right', color: '#6d7175' }}>{read}</td>
            <td style={{ ...td, textAlign: 'right', whiteSpace: 'nowrap' }}>{action}</td>
        </tr>
    );
}

function MetricCard({ label, value, sub }: { label: string; value: string; sub: string }) {
    return (
        <div style={{ flex: '1 1 180px', minWidth: 160, border: '1px solid var(--p-color-border, #e1e1e1)', borderRadius: 12, padding: '14px 16px' }}>
            <div style={{ color: '#6d7175', fontSize: 13 }}>{label}</div>
            <div style={{ fontSize: 26, fontWeight: 700, margin: '2px 0' }}>{value}</div>
            <div style={{ color: '#6d7175', fontSize: 12 }}>{sub}</div>
        </div>
    );
}
