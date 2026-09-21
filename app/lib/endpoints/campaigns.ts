/**
 * Campaigns API — one definition of the /campaigns shapes + functions, mirroring
 * CampaignController + CampaignResource (backend). Also the canonical home for the
 * variable-mapping types (template_variables), which pages/campaigns/variables.ts
 * re-exports alongside its resolution logic.
 */
import { api } from '../api';

/** A contact-derived source a template variable may map to. */
export type ContactField = 'first_name' | 'full_name' | 'shop_name';

/** One template variable's fill rule: a contact field, or a fixed value. */
export interface VarMapping {
    source: 'contact_field' | 'fixed';
    field?: ContactField;
    value?: string;
}

/** template_variables — keyed by the template's body-variable name. */
export type VariableMap = Record<string, VarMapping>;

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

/** GET /campaigns — the light list (no per-row stats). */
export function listCampaigns(): Promise<Campaign[]> {
    return api.get<{ data: Campaign[] }>('/campaigns').then((r) => r.data);
}

/** GET /campaigns/metrics — the KPI band (messages sent 30d + read rate). */
export function getCampaignMetrics(): Promise<CampaignMetrics> {
    return api.get<CampaignMetrics>('/campaigns/metrics');
}

/** GET /campaigns/{id} — one campaign with computed counters + the saved mapping. */
export function getCampaign(id: string): Promise<Campaign> {
    return api.get<Campaign>(`/campaigns/${id}`);
}

/** POST /campaigns — create a draft (name + audience). */
export function createCampaign(input: { name: string; segment_id: number | null }): Promise<Campaign> {
    return api.post<Campaign>('/campaigns', input);
}

/** POST /campaigns/{id}/send — send now. */
export function sendCampaign(id: string, payload: SendPayload): Promise<Campaign> {
    return api.post<Campaign>(`/campaigns/${id}/send`, payload);
}

/** POST /campaigns/{id}/schedule — send at a future time. */
export function scheduleCampaign(id: string, payload: SendPayload): Promise<Campaign> {
    return api.post<Campaign>(`/campaigns/${id}/schedule`, payload);
}

/** POST /campaigns/{id}/cancel — stop a still-pending broadcast. */
export function cancelCampaign(id: string): Promise<Campaign> {
    return api.post<Campaign>(`/campaigns/${id}/cancel`, {});
}

/** DELETE /campaigns/{id} — delete a draft/cancelled campaign. */
export function deleteCampaign(id: string): Promise<void> {
    return api.del(`/campaigns/${id}`);
}
