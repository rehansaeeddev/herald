import { useEffect, useState } from 'react';

/**
 * Fetches an inbound/outbound media file through the auth-gated proxy
 * (/api/herald/media/:id) and returns an object URL for it. A plain src wouldn't
 * carry the session token, so we fetch (App Bridge attaches the token on a
 * same-origin fetch) and hand back a blob URL, revoked on unmount.
 *
 * `enabled` lets a caller skip the fetch entirely — e.g. when the backend has
 * already told us the file is gone (media_status === 'unavailable').
 */
export function useMediaBlob(id: string, enabled = true): { src: string | null; failed: boolean } {
    const [src, setSrc] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (!enabled) return;

        let active = true;
        let objectUrl: string | null = null;

        setSrc(null);
        setFailed(false);

        fetch(`/api/herald/media/${id}`)
            .then((response) => {
                if (!response.ok) throw new Error('media fetch failed');
                return response.blob();
            })
            .then((blob) => {
                if (!active) return;
                objectUrl = URL.createObjectURL(blob);
                setSrc(objectUrl);
            })
            .catch(() => active && setFailed(true));

        return () => {
            active = false;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [id, enabled]);

    return { src, failed };
}
