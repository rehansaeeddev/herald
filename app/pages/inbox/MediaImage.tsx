import { useMediaBlob } from './useMediaBlob';

/**
 * An inbound/outbound image. The media proxy is auth-gated, so we fetch the
 * bytes (see useMediaBlob) and render the resulting blob URL.
 */
export function MediaImage({ id }: { id: string }) {
    const { src, failed } = useMediaBlob(id);

    if (failed) return <s-text color="subdued">Image unavailable</s-text>;
    if (!src) return <s-spinner accessibilitylabel="Loading image" />;
    return <img src={src} alt="Attachment" style={{ maxWidth: '220px', borderRadius: '8px', display: 'block' }} />;
}
