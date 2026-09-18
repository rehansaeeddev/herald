/**
 * Connection state badge — a small dot without a colour fill (filled dot when
 * connected, hollow when not), matching the old Polaris `Badge progress` look.
 * `s-badge` has no `progress`, so the dot is a slotted span. If the web
 * component ignores slotted content, fall back to a tone (see polaris-mapping.md).
 */
export function ConnectionStatusBadge({ connected }: { connected: boolean }) {
    return (
        <s-badge>
            <span
                aria-hidden="true"
                style={{
                    display: 'inline-block',
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    marginInlineEnd: '6px',
                    verticalAlign: 'middle',
                    background: connected ? 'currentColor' : 'transparent',
                    border: connected ? 'none' : '1.5px solid currentColor',
                }}
            />
            {connected ? 'Connected' : 'Disconnected'}
        </s-badge>
    );
}
