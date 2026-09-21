/**
 * Segments API — one definition of the /segments shapes, mirroring
 * SegmentController + SegmentResource (backend). `criteria` is stored in minor
 * units (min_spend_cents); the create form sends a major-unit string the backend
 * converts with the shop currency.
 */
import { api } from '../api';

/** A segment's stored membership rule (minor units for spend). */
export interface Criteria {
    min_orders?: number;
    min_spend_cents?: number;
    tag?: string;
}

export interface Segment {
    id: number;
    name: string;
    criteria: Criteria;
    is_system: boolean;
    member_count: number;
    used_by_campaigns: string[];
}

/** What the create form sends (min_spend is a major-unit decimal string). */
export interface CreateCriteria {
    min_orders?: number;
    min_spend?: string;
    tag?: string;
}

/** GET /segments — every segment for the shop. */
export function listSegments(): Promise<Segment[]> {
    return api.get<{ data: Segment[] }>('/segments').then((r) => r.data);
}

/** POST /segments — create a segment from a name + criteria. */
export function createSegment(input: { name: string; criteria: CreateCriteria }): Promise<void> {
    return api.post('/segments', input).then(() => undefined);
}

/** DELETE /segments/{id}. */
export function deleteSegment(id: number): Promise<void> {
    return api.del(`/segments/${id}`);
}

/** A minimal segment member — enough for the campaign preview's sample recipient. */
export interface SegmentMember {
    id: number;
    name: string | null;
}

/** GET /segments/{id}/members — the opted-in contacts a segment resolves to. */
export function listSegmentMembers(id: number): Promise<SegmentMember[]> {
    return api.get<{ data: SegmentMember[] }>(`/segments/${id}/members`).then((r) => r.data ?? []);
}
