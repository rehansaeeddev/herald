/**
 * A small status dot. Exists because an empty badge would read its a11y label
 * as visible text. Used tone="info" (unread) and tone="success" (online).
 */
const DOT_COLOR: Record<string, string> = {
    subdued: '#8a8a8a',
    success: '#29845a',
    info: '#2c6ecb',
    critical: '#c9231b',
    attention: '#b98900',
};

export function Dot({ tone = 'subdued', size = 8 }: { tone?: string; size?: number }) {
    return (
        <span
            aria-hidden="true"
            style={{
                display: 'inline-block',
                width: `${size}px`,
                height: `${size}px`,
                borderRadius: '50%',
                background: DOT_COLOR[tone] ?? DOT_COLOR.subdued,
            }}
        />
    );
}
