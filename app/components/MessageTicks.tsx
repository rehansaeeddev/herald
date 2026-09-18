/**
 * WhatsApp delivery ticks for an OUTBOUND message:
 *   sent → 1 grey tick · delivered → 2 grey · read → 2 blue · failed → red "!"
 */
const GREY = '#8696a0';
const BLUE = '#53bdeb';

export function MessageTicks({ status }: { status: string }) {
    if (status === 'failed') {
        return (
            <span role="img" aria-label="Failed" title="Failed to send" style={{ color: '#c9231b', fontWeight: 700 }}>
                !
            </span>
        );
    }

    const double = status === 'delivered' || status === 'read';
    const color = status === 'read' ? BLUE : GREY;
    const label = status === 'read' ? 'Read' : status === 'delivered' ? 'Delivered' : 'Sent';
    const stroke = {
        stroke: color,
        strokeWidth: 1.6,
        fill: 'none',
        strokeLinecap: 'round' as const,
        strokeLinejoin: 'round' as const,
    };

    return double ? (
        <svg width="20" height="12" viewBox="0 0 20 12" role="img" aria-label={label}>
            <path d="M2 6.5 L5.5 10 L12 2.5" {...stroke} />
            <path d="M8 6.5 L11.5 10 L18 2.5" {...stroke} />
        </svg>
    ) : (
        <svg width="14" height="12" viewBox="0 0 14 12" role="img" aria-label={label}>
            <path d="M2 6.5 L5.5 10 L12 2.5" {...stroke} />
        </svg>
    );
}
