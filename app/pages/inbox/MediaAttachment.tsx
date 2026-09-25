import { useMediaBlob } from './useMediaBlob';

/**
 * Non-image inbound media (item 54): audio/voice, video, document, sticker.
 * Each fetches the file through the auth-gated proxy (useMediaBlob) and renders
 * a native player or a download link. The "no longer available" case is handled
 * by the caller (MessageBody) from media_status before we ever fetch.
 */

export function MediaAudio({ id, isVoice }: { id: string; isVoice: boolean }) {
    const { src, failed } = useMediaBlob(id);
    const label = isVoice ? '🎤 Voice message' : '🎵 Audio';

    if (failed) return <Unavailable>Audio couldn’t be loaded.</Unavailable>;
    if (!src) return <s-spinner accessibilitylabel="Loading audio" />;
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <s-text color="subdued">{label}</s-text>
            <audio controls src={src} style={{ maxWidth: 260, display: 'block' }} />
        </div>
    );
}

export function MediaVideo({ id }: { id: string }) {
    const { src, failed } = useMediaBlob(id);

    if (failed) return <Unavailable>Video couldn’t be loaded.</Unavailable>;
    if (!src) return <s-spinner accessibilitylabel="Loading video" />;
    return <video controls src={src} style={{ maxWidth: 260, borderRadius: 8, display: 'block' }} />;
}

export function MediaSticker({ id }: { id: string }) {
    const { src, failed } = useMediaBlob(id);

    if (failed) return <s-text color="subdued">Sticker unavailable</s-text>;
    if (!src) return <s-spinner accessibilitylabel="Loading sticker" />;
    return <img src={src} alt="Sticker" style={{ width: 120, height: 120, objectFit: 'contain', display: 'block' }} />;
}

export function MediaDocument({ id, filename, caption }: { id: string; filename: string | null; caption: string | null }) {
    const { src, failed } = useMediaBlob(id);
    const name = filename || 'Document';

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span aria-hidden>📄</span>
                {failed ? (
                    <s-text color="subdued">{name} — no longer available</s-text>
                ) : !src ? (
                    <s-text color="subdued">{name}</s-text>
                ) : (
                    <a href={src} download={name} target="_blank" rel="noreferrer" style={{ color: 'var(--p-color-text-link, #005bd3)' }}>
                        {name}
                    </a>
                )}
            </div>
            {caption ? <span>{caption}</span> : null}
        </div>
    );
}

function Unavailable({ children }: { children: React.ReactNode }) {
    return <s-text color="subdued">{children}</s-text>;
}
