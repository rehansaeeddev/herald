import { useEffect, useState } from 'react';

/**
 * An inbound/outbound image. The media proxy (/api/herald/media/:id) is
 * auth-gated, so a plain <img src> wouldn't carry the session token — fetch it
 * (App Bridge attaches the token on same-origin fetch) and render the blob.
 */
export function MediaImage({ id }: { id: string }) {
    const [src, setSrc] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let active = true;
        let objectUrl: string | null = null;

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
    }, [id]);

    if (failed) return <s-text color="subdued">Image unavailable</s-text>;
    if (!src) return <s-spinner accessibilitylabel="Loading image" />;
    return <img src={src} alt="Attachment" style={{ maxWidth: '220px', borderRadius: '8px', display: 'block' }} />;
}
