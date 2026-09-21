/**
 * Templates API — the single source of truth for the shape of every WhatsApp
 * template endpoint. Pages import `Template` and these functions instead of
 * re-declaring the response shape at the call site, so a mismatch with the
 * backend is a build error HERE, not a runtime crash in a merchant's inbox
 * (which is exactly how the inbox picker broke: it guessed `{ data }` for an
 * endpoint that returns `{ templates }`).
 *
 * Types mirror TemplateResource (backend app/Http/Resources/TemplateResource.php)
 * and the wrappers each TemplateController action returns.
 */
import { api } from '../api';

/** Template lifecycle state — the backend `status` enum. */
export type TemplateStatus = 'draft' | 'in_review' | 'approved' | 'rejected' | 'paused' | 'disabled';

/** What a send needs, derived from the template's components (backend `send_spec`). */
export interface TemplateSendSpec {
    header_format: string;
    header_has_var: boolean;
    body_vars: string[];
    buttons: { index: number; sub_type: string; needs_param: 'coupon' | 'url_suffix' | null }[];
}

/** Who references a template — names, for the "used in N" warning before a delete. */
export interface TemplateUsedBy {
    automations: string[];
    campaigns: string[];
}

/**
 * A WhatsApp message template, exactly as GET /templates returns each row. This
 * is the superset: the inbox picker and campaign modal read a subset of it, but
 * the shape is declared once, here.
 */
export interface Template {
    id: number;
    name: string;
    category: string;
    language: string;
    status: TemplateStatus;
    meta_template_id: string | null;
    rejection_reason: string | null;
    body: string;
    header: { format: string; text?: string } | null;
    footer: string | null;
    buttons: Array<{ type: string; text: string; value?: string }>;
    variables: string[];
    sample_values: Record<string, string>;
    send_spec: TemplateSendSpec;
    sends_count: number;
    last_used_at: string | null;
    used_by: TemplateUsedBy;
    is_draft: boolean;
    can_send: boolean;
    updated_at: string | null;
}

/** Fields a create/edit/submit sends — mirrors the controller's validateTemplate(). */
export interface TemplateWritePayload {
    name: string;
    category: string;
    language: string;
    body: string;
    footer?: string;
    buttons?: Array<{ type: string; text: string; value?: string }>;
    values?: Record<string, string>;
}

export interface ListTemplatesParams {
    per_page?: number;
    status?: string;
    category?: string;
    q?: string;
}

/** GET /templates — every template for the shop (drafts + synced), newest first. */
export function listTemplates(params?: ListTemplatesParams): Promise<Template[]> {
    // Named params → the transport's generic query record (values are all string|number).
    return api
        .get<{ templates: Template[] }>('/templates', { params: params as Record<string, string | number | undefined> })
        .then((r) => r.templates);
}

/** GET /templates/{id} — one template, for the editor. */
export function getTemplate(id: string): Promise<Template> {
    return api.get<{ template: Template }>(`/templates/${id}`).then((r) => r.template);
}

/** POST /templates — create a draft, or (mode:'submit') create + submit for review. */
export function createTemplate(input: TemplateWritePayload & { mode?: 'submit' }): Promise<Template> {
    return api.post<{ template: Template }>('/templates', input).then((r) => r.template);
}

/** PUT /templates/{id} — edit a draft (it stays a draft). */
export function updateTemplateDraft(id: string, payload: TemplateWritePayload): Promise<Template> {
    return api.put<{ template: Template }>(`/templates/${id}`, payload).then((r) => r.template);
}

/** POST /templates/{id}/submit — submit a draft/synced template for review. */
export function submitTemplate(id: string, payload: TemplateWritePayload): Promise<Template> {
    return api.post<{ template: Template }>(`/templates/${id}/submit`, payload).then((r) => r.template);
}

/** POST /templates/sync — pull the WABA's templates from Meta; returns the count + fresh list. */
export function syncTemplates(): Promise<{ synced: number; templates: Template[] }> {
    return api.post<{ synced: number; templates: Template[] }>('/templates/sync');
}

/** POST /templates/{id}/test-send — send a test; resolves to the WhatsApp message id. */
export function testSendTemplate(
    id: string,
    input: {
        to: string;
        header_media?: string;
        header_text?: string;
        body: Record<string, string>;
        buttons: Record<string, string>;
    },
): Promise<{ wamid: string }> {
    return api.post<{ wamid: string }>(`/templates/${id}/test-send`, input);
}

/** DELETE /templates/{id} — delete a draft locally / a synced template on Meta. */
export function deleteTemplate(id: number, confirm?: boolean): Promise<void> {
    return api.del(`/templates/${id}${confirm ? '?confirm=1' : ''}`);
}
