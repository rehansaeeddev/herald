import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../../lib/api';
import { queryClient } from '../../lib/queryClient';
import type { TemplateSendSpec } from '../inbox/api';
import { campaignSendable, type VariableMap } from './variables';

/** The template fields the send modal needs — a superset of the inbox/list types. */
export interface SendableTemplate {
    id: number;
    name: string;
    language: string;
    status: string;
    body: string;
    footer: string | null;
    buttons: Array<{ type: string; text: string; value?: string }>;
    sample_values: Record<string, string>;
    send_spec: TemplateSendSpec;
    can_send: boolean;
}

export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'cancelled' | 'failed';

export interface Campaign {
    id: number;
    name: string;
    status: CampaignStatus;
    segment_id: number | null;
    template_name: string | null;
    template_language: string | null;
    template_variables: VariableMap | null;
    variable_fallback: string | null;
    scheduled_at: string | null;
    sent_at: string | null;
    updated_at: string | null;
    // Present only on show() — the list is deliberately light (item 33b).
    recipient_count?: number;
    sent_count?: number;
    delivered_count?: number;
    replied_count?: number;
}

export interface CampaignMetrics {
    messages_sent: number;
    read_rate: number;
    range_days: number;
}

/** Fields a send/schedule submits alongside the campaign. */
export interface SendPayload {
    template_name: string;
    language: string;
    template_variables: VariableMap;
    fallback: string;
    scheduled_at?: string;
}

export function useCampaigns() {
    return useQuery({
        queryKey: ['campaigns'],
        queryFn: () => api.get<{ data: Campaign[] }>('/campaigns'),
        select: (response) => response.data,
    });
}

/** The KPI band — messages sent (30d) + read rate. Real numbers only. */
export function useCampaignMetrics() {
    return useQuery({
        queryKey: ['campaign-metrics'],
        queryFn: () => api.get<CampaignMetrics>('/campaigns/metrics'),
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
        queryFn: () => api.get<Campaign>(`/campaigns/${id}`),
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
        queryFn: () => api.get<{ shop: { name: string | null; domain: string } }>('/shop'),
        select: (response) => response.shop,
    });
}

/** Segments for the create modal's audience picker. */
export function useSegments() {
    return useQuery({
        queryKey: ['segments'],
        queryFn: () => api.get<{ data: Array<{ id: number; name: string; member_count: number }> }>('/segments'),
        select: (response) => response.data,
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
        queryFn: () => api.get<{ templates: SendableTemplate[] }>('/templates', { params: { per_page: 100 } }),
        select: (response) => response.templates.filter((t) => t.can_send && campaignSendable(t.send_spec)),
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
                ? api.get<{ data: Array<{ name: string | null }> }>(`/segments/${segmentId}/members`)
                : api.get<{ data: Array<{ name: string | null }> }>('/contacts', {
                      params: { consent: 'subscribed', per_page: 1 },
                  }),
        select: (response) => response.data?.[0] ?? null,
        staleTime: 60_000,
    });
}

export function useCreateCampaign() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: { name: string; segment_id: number | null }) => api.post<Campaign>('/campaigns', input),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
    });
}

export function useSendCampaign(id: string) {
    return useMutation({
        mutationFn: (payload: SendPayload) => api.post<Campaign>(`/campaigns/${id}/send`, payload),
        onSuccess: () => invalidateCampaign(id),
    });
}

export function useScheduleCampaign(id: string) {
    return useMutation({
        mutationFn: (payload: SendPayload) => api.post<Campaign>(`/campaigns/${id}/schedule`, payload),
        onSuccess: () => invalidateCampaign(id),
    });
}

export function useCancelCampaign(id: string) {
    return useMutation({
        mutationFn: () => api.post<Campaign>(`/campaigns/${id}/cancel`, {}),
        onSuccess: () => invalidateCampaign(id),
    });
}

export function useDeleteCampaign(id: string) {
    return useMutation({
        mutationFn: () => api.del(`/campaigns/${id}`),
        onSuccess: () => invalidateCampaign(id),
    });
}

function invalidateCampaign(id: string) {
    queryClient.invalidateQueries({ queryKey: ['campaigns'] });
    queryClient.invalidateQueries({ queryKey: ['campaign', id] });
    queryClient.invalidateQueries({ queryKey: ['campaign-metrics'] });
}
