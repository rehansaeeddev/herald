/**
 * AI API — the /api/ai/* surface (separate from /api/herald/*). Mirrors the
 * Laravel AiController + SuggestReplyController. The key never reaches the
 * client; status only says whether the feature is on.
 */
import { api } from '../api';

const AI_BASE = '/api/ai';

export interface AiStatus {
    enabled: boolean;
    model: string | null;
}

export interface ReplySuggestion {
    reply: string;
    confidence: number;
    handoff: boolean;
    reason: string | null;
}

/** GET /ai/status — whether AI features should be shown. */
export function getAiStatus(signal?: AbortSignal): Promise<AiStatus> {
    return api.get<AiStatus>('/status', { base: AI_BASE, signal });
}

/** POST /ai/conversations/{id}/suggest-reply — a drafted reply (nothing is sent). */
export function suggestReply(conversationId: string, signal?: AbortSignal): Promise<ReplySuggestion> {
    return api.post<ReplySuggestion>(`/conversations/${conversationId}/suggest-reply`, undefined, { base: AI_BASE, signal });
}
