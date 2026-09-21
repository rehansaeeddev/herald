/**
 * Automations API — one definition of the shape every automation endpoint
 * returns, mirroring AutomationController + AutomationResource (backend). Pages
 * import these types + functions instead of re-declaring the response at the call
 * site, so a mismatch with the backend is a build error here (see lib/endpoints/
 * templates.ts for why that matters).
 */
import { api } from '../api';

/** The triggers the backend actually fires — the only ones create/switch may use. */
export const SUPPORTED_TRIGGERS = ['cart_abandoned', 'order_placed', 'order_fulfilled'] as const;
export type SupportedTrigger = (typeof SUPPORTED_TRIGGERS)[number];

/** Human labels for every trigger (unsupported ones still appear on old automations). */
export const TRIGGER_LABELS: Record<string, string> = {
    cart_abandoned: 'Abandoned cart',
    order_placed: 'Order placed',
    order_fulfilled: 'Order fulfilled',
    order_delivered: 'Order delivered',
    back_in_stock: 'Back in stock',
    tagged_vip: 'Customer tagged',
};

export type AutomationStatus = 'draft' | 'active' | 'paused';

export interface AutomationStep {
    id: number;
    position: number;
    template_name: string | null;
    delay_minutes: number;
    body: string | null;
}

export interface Automation {
    id: number;
    name: string;
    category: string;
    trigger: string;
    /** False → stuck on a trigger we can't fire yet (fixable in the builder). */
    trigger_supported: boolean;
    status: AutomationStatus;
    config: { templateName?: string; delayMinutes?: number; language?: string } & Record<string, unknown>;
    // Funnel counters, computed live from the messages the sends produced.
    sent_count: number;
    delivered_count: number;
    read_count: number;
    last_sent_at: string | null;
    steps: AutomationStep[];
    updated_at: string | null;
}

export interface AutomationMetrics {
    messages_sent: number;
    read_rate: number;
    active_count: number;
    total_count: number;
}

/** Fields the builder / create modal send. Trigger is only sent to switch it. */
export interface AutomationWritePayload {
    name?: string;
    trigger?: SupportedTrigger;
    category?: string;
    config?: Record<string, unknown>;
    steps?: Array<{ template_name: string | null; delay_minutes: number; body?: string | null }>;
}

/** GET /automations — the list + a small metrics block (no per-row envelope). */
export function listAutomations(): Promise<{ automations: Automation[]; metrics: AutomationMetrics }> {
    return api
        .get<{ data: Automation[]; metrics: AutomationMetrics }>('/automations')
        .then((r) => ({ automations: r.data, metrics: r.metrics }));
}

/** GET /automations/{id} — one automation with its steps + live counters. */
export function getAutomation(id: string): Promise<Automation> {
    return api.get<Automation>(`/automations/${id}`);
}

/** POST /automations — create a draft (+ optional steps). */
export function createAutomation(input: AutomationWritePayload): Promise<Automation> {
    return api.post<Automation>('/automations', input);
}

/** PATCH /automations/{id} — update fields / switch trigger / replace steps. */
export function updateAutomation(id: string, input: AutomationWritePayload): Promise<Automation> {
    return api.patch<Automation>(`/automations/${id}`, input);
}

/** POST /automations/{id}/activate — turn it on (422 if unsupported/unconfigured). */
export function activateAutomation(id: string): Promise<Automation> {
    return api.post<Automation>(`/automations/${id}/activate`, {});
}

/** POST /automations/{id}/pause — turn it off. */
export function pauseAutomation(id: string): Promise<Automation> {
    return api.post<Automation>(`/automations/${id}/pause`, {});
}

/** DELETE /automations/{id} — delete it (steps cascade). */
export function deleteAutomation(id: string): Promise<void> {
    return api.del(`/automations/${id}`);
}
