import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { queryClient } from '../../lib/queryClient';
import {
    cancelCampaign,
    createCampaign,
    deleteCampaign,
    getCampaign,
    getCampaignMetrics,
    listCampaigns,
    scheduleCampaign,
    sendCampaign,
    type SendPayload,
} from '../../lib/endpoints/campaigns';
import { listSegmentMembers, listSegments } from '../../lib/endpoints/segments';
import { getShop } from '../../lib/endpoints/shop';
import { listTemplates, type Template } from '../../lib/endpoints/templates';
import { campaignSendable } from './variables';

// Shapes live in lib/endpoints/campaigns.ts; re-exported for this page's imports.
export type { Campaign, CampaignStatus, CampaignMetrics, SendPayload } from '../../lib/endpoints/campaigns';

/** The template fields the send modal needs — a view of the canonical Template. */
export type SendableTemplate = Template;

export function useCampaigns() {
    return useQuery({
        queryKey: ['campaigns'],
        queryFn: () => listCampaigns(),
    });
}

/** The KPI band — messages sent (30d) + read rate. Real numbers only. */
export function useCampaignMetrics() {
    return useQuery({
        queryKey: ['campaign-metrics'],
        queryFn: () => getCampaignMetrics(),
    });
}

/**
 * One campaign with computed counters + the saved mapping (show). Polls only
 * while it's actually going out — sending, or scheduled and already due — and
 * stops once it's sent/cancelled (item 33b / D2).
 */
export function useCampaign(id: string) {
    return useQuery({
        queryKey: ['campaign', id],
        queryFn: () => getCampaign(id),
        refetchInterval: (query) => {
            const campaign = query.state.data;
            if (!campaign) return false;
            if (campaign.status === 'sending') return 4000;
            if (campaign.status === 'scheduled' && campaign.scheduled_at && new Date(campaign.scheduled_at) <= new Date()) return 4000;
            return false;
        },
    });
}

/** Shop name — for the "Store name" variable + the preview header. Shared cache. */
export function useShop() {
    return useQuery({
        queryKey: ['shop'],
        queryFn: () => getShop(),
    });
}

/** Segments for the create modal's audience picker. */
export function useSegments() {
    return useQuery({
        queryKey: ['segments'],
        queryFn: () => listSegments(),
    });
}

/**
 * Approved templates a campaign can actually broadcast: approved (can_send) AND
 * fillable without a media header or button param (campaignSendable). A template
 * with body {{variables}} stays in — those get mapped in the modal.
 */
export function useSendableTemplates() {
    return useQuery({
        queryKey: ['templates', 'campaign-sendable'],
        queryFn: () => listTemplates({ per_page: 100 }),
        select: (templates) => templates.filter((t) => t.can_send && campaignSendable(t.send_spec)),
        staleTime: 60_000,
    });
}

/**
 * A real recipient from the campaign's audience, for the live preview — the
 * segment's members, or any subscribed contact when it targets all opted-in.
 * Null when the audience is empty (the modal falls back to a sample contact).
 */
export function useSampleRecipient(segmentId: number | null, enabled: boolean) {
    return useQuery({
        queryKey: ['campaign-sample', segmentId],
        enabled,
        queryFn: () =>
            segmentId
                ? listSegmentMembers(segmentId)
                : api
                      .get<{ data: Array<{ name: string | null }> }>('/contacts', { params: { consent: 'subscribed', per_page: 1 } })
                      .then((r) => r.data ?? []),
        select: (rows) => rows[0] ?? null,
        staleTime: 60_000,
    });
}

export function useCreateCampaign() {
    const qc = useQueryClient();
    return useMutation({
        mutationFn: (input: { name: string; segment_id: number | null }) => createCampaign(input),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['campaigns'] }),
    });
}

export function useSendCampaign(id: string) {
    return useMutation({
        mutationFn: (payload: SendPayload) => sendCampaign(id, payload),
        onSuccess: () => invalidateCampaign(id),
    });
}

export function useScheduleCampaign(id: string) {
    return useMutation({
        mutationFn: (payload: SendPayload) => scheduleCampaign(id, payload),
        onSuccess: () => invalidateCampaign(id),
    });
}

export function useCancelCampaign(id: string) {
    return useMutation({
        mutationFn: () => cancelCampaign(id),
        onSuccess: () => invalidateCampaign(id),
    });
}

export function useDeleteCampaign(id: string) {
    return useMutation({
        mutationFn: () => deleteCampaign(id),
        onSuccess: () => invalidateCampaign(id),
    });
}

function invalidateCampaign(id: string) {
    queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    queryClient.invalidateQueries({ queryKey: ['campaign', id] });
    queryClient.invalidateQueries({ queryKey: ['campaign-metrics'] });
}
