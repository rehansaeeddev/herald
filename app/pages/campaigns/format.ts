import type { CampaignStatus } from './api';

/** Badge tone + label per campaign status (matches the Node StatusBadge). */
export function statusBadge(status: CampaignStatus): { tone?: 'success' | 'info' | 'warning' | 'critical'; label: string } {
    switch (status) {
        case 'sent':
            return { tone: 'success', label: 'Sent' };
        case 'sending':
            return { tone: 'warning', label: 'Sending' };
        case 'scheduled':
            return { tone: 'info', label: 'Scheduled' };
        case 'cancelled':
            return { label: 'Cancelled' };
        case 'failed':
            return { tone: 'critical', label: 'Failed' };
        default:
            return { label: 'Draft' };
    }
}

/** True while a campaign is still going out — the detail page polls in this state. */
export function isInFlight(status: CampaignStatus): boolean {
    return status === 'sending' || status === 'scheduled';
}

const dateFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const timeFmt = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** The sub-line under a campaign's name: what its status means, with a time. */
export function audienceLine(campaign: { status: CampaignStatus; scheduled_at: string | null; sent_at: string | null }): string {
    switch (campaign.status) {
        case 'scheduled':
            return campaign.scheduled_at ? `Sends ${timeFmt.format(new Date(campaign.scheduled_at))}` : 'Scheduled';
        case 'sending':
            return 'Sending now';
        case 'sent':
            return campaign.sent_at ? `Sent ${dateFmt.format(new Date(campaign.sent_at))}` : 'Sent';
        case 'cancelled':
            return 'Cancelled';
        case 'failed':
            return 'Couldn’t send';
        default:
            return 'Draft';
    }
}

export function formatDateTime(value: string | null): string {
    return value ? timeFmt.format(new Date(value)) : '—';
}
