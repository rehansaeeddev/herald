import { useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router';

import { ApiError } from '../lib/api';
import { toastError, toastSuccess } from '../lib/toast';
import { Modal } from '../components/Modal';
import { useCampaign, useCancelCampaign, useDeleteCampaign } from './campaigns/api';
import { audienceLine, formatDateTime, isInFlight, statusBadge } from './campaigns/format';
import { mappingSummary } from './campaigns/variables';
import { SendCampaignModal } from './campaigns/SendCampaignModal';

/**
 * Campaign detail route (/app/campaigns/:id) — deep-linkable. Loads the live
 * counters from show() (the list is light) and hosts the actions: send / schedule
 * (draft or scheduled), cancel (scheduled or sending), delete (draft or
 * cancelled). Polls only while the campaign is going out.
 */
export default function CampaignDetail() {
    const { id = '' } = useParams();
    const navigate = useNavigate();
    const { data: campaign, isLoading, error } = useCampaign(id);

    const [sendOpen, setSendOpen] = useState(false);
    const [confirm, setConfirm] = useState<null | 'cancel' | 'delete'>(null);

    const cancel = useCancelCampaign(id);
    const del = useDeleteCampaign(id);

    if (isLoading) {
        return (
            <s-page heading="Campaign">
                <s-spinner accessibilitylabel="Loading campaign" />
            </s-page>
        );
    }

    if (error || !campaign) {
        const notFound = error instanceof ApiError && error.status === 404;
        return (
            <s-page heading="Campaign">
                <s-section>
                    <s-banner tone="critical" heading={notFound ? 'Campaign not found' : 'Couldn’t load this campaign'}>
                        <s-paragraph>
                            <s-link onClick={() => navigate('/campaigns')}>Back to campaigns</s-link>
                        </s-paragraph>
                    </s-banner>
                </s-section>
            </s-page>
        );
    }

    const badge = statusBadge(campaign.status);
    const canSend = campaign.status === 'draft' || campaign.status === 'scheduled';
    const canCancel = campaign.status === 'scheduled' || campaign.status === 'sending';
    const canDelete = campaign.status === 'draft' || campaign.status === 'cancelled';

    async function runCancel() {
        try {
            await cancel.mutateAsync();
            toastSuccess('Campaign cancelled.');
            setConfirm(null);
        } catch (e) {
            toastError(e instanceof ApiError ? e.message : 'Couldn’t cancel the campaign.');
        }
    }

    async function runDelete() {
        try {
            await del.mutateAsync();
            toastSuccess('Campaign deleted.');
            navigate('/campaigns');
        } catch (e) {
            toastError(e instanceof ApiError ? e.message : 'Couldn’t delete the campaign.');
        }
    }

    return (
        <s-page heading={campaign.name} inlineSize="large">
            <s-button slot="secondary-actions" onClick={() => navigate('/campaigns')}>
                Back to campaigns
            </s-button>

            <s-section>
                <s-stack direction="inline" gap="small-200" alignItems="center">
                    <s-badge tone={badge.tone}>{badge.label}</s-badge>
                    <s-text color="subdued">{audienceLine(campaign)}</s-text>
                </s-stack>
            </s-section>

            {/* Counters — projected audience before send; live results after. */}
            <s-section>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                    <Stat label="Recipients" value={typeof campaign.recipient_count === 'number' ? campaign.recipient_count.toLocaleString() : '—'} />
                    {isInFlight(campaign.status) || campaign.status === 'sent' || campaign.status === 'failed' ? (
                        <>
                            <Stat label="Sent" value={(campaign.sent_count ?? 0).toLocaleString()} />
                            <Stat label="Delivered" value={pct(campaign.delivered_count, campaign.sent_count)} />
                            <Stat label="Replied" value={pct(campaign.replied_count, campaign.sent_count)} />
                        </>
                    ) : null}
                </div>
                {campaign.status === 'scheduled' && campaign.scheduled_at ? (
                    <s-paragraph color="subdued">Scheduled for {formatDateTime(campaign.scheduled_at)}.</s-paragraph>
                ) : null}
            </s-section>

            {/* How it was filled — the saved variable mapping (addition #3). */}
            {campaign.template_name ? (
                <s-section heading="Message">
                    <s-stack direction="block" gap="small-300">
                        <s-text>
                            {campaign.status === 'draft' ? 'Will send with ' : 'Sent with '}
                            <s-text fontWeight="bold">{campaign.template_name}</s-text>
                        </s-text>
                        {campaign.template_variables && Object.keys(campaign.template_variables).length > 0 ? (
                            <ul style={{ margin: 0, paddingLeft: 18, color: '#42474c', fontSize: 14 }}>
                                {Object.entries(campaign.template_variables).map(([name, entry]) => (
                                    <li key={name}>
                                        <code>{`{{${name}}}`}</code> ← {mappingSummary(entry)}
                                    </li>
                                ))}
                                {campaign.variable_fallback ? (
                                    <li style={{ color: '#6d7175' }}>Missing names shown as “{campaign.variable_fallback}”.</li>
                                ) : null}
                            </ul>
                        ) : (
                            <s-text color="subdued">No variables.</s-text>
                        )}
                    </s-stack>
                </s-section>
            ) : null}

            {/* Actions — only when there's at least one to offer. */}
            {canSend || canCancel || canDelete ? (
                <s-section>
                    <s-stack direction="inline" gap="small-200">
                        {canSend ? (
                            <s-button variant="primary" onClick={() => setSendOpen(true)}>
                                {campaign.status === 'scheduled' ? 'Reschedule or send now' : 'Send or schedule'}
                            </s-button>
                        ) : null}
                        {canCancel ? (
                            <s-button tone="critical" onClick={() => setConfirm('cancel')}>
                                Cancel
                            </s-button>
                        ) : null}
                        {canDelete ? (
                            <s-button variant="tertiary" tone="critical" onClick={() => setConfirm('delete')}>
                                Delete
                            </s-button>
                        ) : null}
                    </s-stack>
                </s-section>
            ) : null}

            <SendCampaignModal campaign={sendOpen ? campaign : null} onClose={() => setSendOpen(false)} />

            <ConfirmDialog
                open={confirm === 'cancel'}
                heading="Cancel this campaign?"
                confirmLabel="Cancel campaign"
                busy={cancel.isPending}
                onConfirm={runCancel}
                onClose={() => setConfirm(null)}
            >
                Its queued messages won’t be sent. Messages already delivered are unaffected.
            </ConfirmDialog>

            <ConfirmDialog
                open={confirm === 'delete'}
                heading="Delete this campaign?"
                confirmLabel="Delete"
                busy={del.isPending}
                onConfirm={runDelete}
                onClose={() => setConfirm(null)}
            >
                This removes the campaign for good. Only drafts and cancelled campaigns can be deleted.
            </ConfirmDialog>
        </s-page>
    );
}

function pct(part: number | undefined, whole: number | undefined): string {
    if (!whole) return '—';
    return `${Math.round(((part ?? 0) / whole) * 100)}%`;
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div style={{ flex: '1 1 130px', minWidth: 120, border: '1px solid var(--p-color-border, #e1e1e1)', borderRadius: 12, padding: '12px 14px' }}>
            <div style={{ color: '#6d7175', fontSize: 13 }}>{label}</div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{value}</div>
        </div>
    );
}

function ConfirmDialog({
    open,
    heading,
    confirmLabel,
    busy,
    onConfirm,
    onClose,
    children,
}: {
    open: boolean;
    heading: string;
    confirmLabel: string;
    busy: boolean;
    onConfirm: () => void;
    onClose: () => void;
    children: ReactNode;
}) {
    return (
        <Modal open={open} onClose={onClose} heading={heading}>
            <s-stack direction="block" gap="base">
                <s-paragraph>{children}</s-paragraph>
                <s-stack direction="inline" gap="small-200">
                    <s-button variant="primary" tone="critical" onClick={onConfirm} loading={busy || undefined}>
                        {confirmLabel}
                    </s-button>
                    <s-button variant="tertiary" onClick={onClose}>
                        Keep
                    </s-button>
                </s-stack>
            </s-stack>
        </Modal>
    );
}
