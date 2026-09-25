import type { ApiMessage } from './api';

/**
 * How a message should render in the thread (item 54). Kept as a pure function
 * so the routing — especially the honest "media is gone" decision — is unit
 * tested without rendering the whole thread.
 */
export type MessageKind =
    | 'text'
    | 'location'
    | 'contacts'
    | 'image'
    | 'sticker'
    | 'audio'
    | 'video'
    | 'document'
    | 'media-unavailable'
    | 'media-other';

type Routable = Pick<ApiMessage, 'type' | 'media_id' | 'media_type' | 'media_status' | 'payload'>;

export function messageKind(message: Routable): MessageKind {
    if (message.type === 'location' && message.payload) return 'location';
    if (message.type === 'contacts' && message.payload) return 'contacts';

    if (message.media_id) {
        // Archived-and-pruned or never downloaded — the backend has told us the
        // file is gone, so we render an honest note instead of fetching a 410.
        if (message.media_status === 'unavailable') return 'media-unavailable';
        switch (message.media_type) {
            case 'image':
                return 'image';
            case 'sticker':
                return 'sticker';
            case 'audio':
                return 'audio';
            case 'video':
                return 'video';
            case 'document':
                return 'document';
            default:
                return 'media-other';
        }
    }

    return 'text';
}

/** A human word for the "no longer available" line. */
export function mediaNoun(mediaType: string | null, isVoice: boolean): string {
    switch (mediaType) {
        case 'image':
            return 'photo';
        case 'audio':
            return isVoice ? 'voice message' : 'audio';
        case 'video':
            return 'video';
        case 'document':
            return 'document';
        case 'sticker':
            return 'sticker';
        default:
            return 'file';
    }
}
