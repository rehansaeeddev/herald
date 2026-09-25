import { describe, expect, it } from 'vitest';

import { mediaNoun, messageKind } from './messageKind';
import type { ApiMessage } from './api';

/** A message with only the fields messageKind reads; the rest are irrelevant. */
function message(overrides: Partial<ApiMessage>): ApiMessage {
    return {
        type: 'text',
        media_id: null,
        media_type: null,
        media_status: null,
        payload: null,
        ...overrides,
    } as ApiMessage;
}

describe('messageKind', () => {
    it('routes a plain text message to text', () => {
        expect(messageKind(message({ type: 'text' }))).toBe('text');
    });

    it('routes each media type by media_type', () => {
        expect(messageKind(message({ media_id: 'm', media_type: 'image' }))).toBe('image');
        expect(messageKind(message({ media_id: 'm', media_type: 'sticker' }))).toBe('sticker');
        expect(messageKind(message({ media_id: 'm', media_type: 'audio' }))).toBe('audio');
        expect(messageKind(message({ media_id: 'm', media_type: 'video' }))).toBe('video');
        expect(messageKind(message({ media_id: 'm', media_type: 'document' }))).toBe('document');
    });

    it('prefers the unavailable state over the media type, so we never fetch a gone file', () => {
        expect(messageKind(message({ media_id: 'm', media_type: 'image', media_status: 'unavailable' }))).toBe('media-unavailable');
        expect(messageKind(message({ media_id: 'm', media_type: 'document', media_status: 'unavailable' }))).toBe('media-unavailable');
    });

    it('falls back to media-other for an unknown media type', () => {
        expect(messageKind(message({ media_id: 'm', media_type: 'contact-blob' }))).toBe('media-other');
    });

    it('routes location and contacts only when a payload is present', () => {
        expect(messageKind(message({ type: 'location', payload: { latitude: 1, longitude: 2 } }))).toBe('location');
        expect(messageKind(message({ type: 'contacts', payload: { contacts: [] } }))).toBe('contacts');
        // A payload-less location shouldn't crash the card renderer — treat as text.
        expect(messageKind(message({ type: 'location', payload: null }))).toBe('text');
    });
});

describe('mediaNoun', () => {
    it('names each media type', () => {
        expect(mediaNoun('image', false)).toBe('photo');
        expect(mediaNoun('video', false)).toBe('video');
        expect(mediaNoun('document', false)).toBe('document');
        expect(mediaNoun('sticker', false)).toBe('sticker');
        expect(mediaNoun(null, false)).toBe('file');
    });

    it('distinguishes a voice note from an uploaded audio file', () => {
        expect(mediaNoun('audio', true)).toBe('voice message');
        expect(mediaNoun('audio', false)).toBe('audio');
    });
});
