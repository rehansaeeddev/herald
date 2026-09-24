import type { KeyboardEvent, ReactNode } from 'react';

/**
 * The ≤767px replacement for a desktop table row (see docs/designs/responsive.md).
 * A tappable stacked card: a primary line, up to two secondary lines, an optional
 * leading control (bulk checkbox) and an optional trailing node (badge / action).
 * The whole card is the tap target when `onClick` is set; leading/trailing
 * controls stop propagation so they don't trigger it. ≥44px tall for touch.
 */
export function MobileCard({
    onClick,
    leading,
    title,
    lines,
    trailing,
}: {
    onClick?: () => void;
    leading?: ReactNode;
    title: ReactNode;
    lines?: ReactNode[];
    trailing?: ReactNode;
}) {
    const tappable = typeof onClick === 'function';
    return (
        <div
            {...(tappable
                ? {
                      role: 'button' as const,
                      tabIndex: 0,
                      onClick,
                      onKeyDown: (e: KeyboardEvent) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onClick?.();
                          }
                      },
                  }
                : {})}
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                minHeight: 44,
                padding: 12,
                border: '1px solid var(--p-color-border, #e1e1e1)',
                borderRadius: 12,
                background: 'var(--p-color-bg-surface, #fff)',
                cursor: tappable ? 'pointer' : 'default',
            }}
        >
            {leading != null ? (
                <div onClick={(e) => e.stopPropagation()} role="presentation" style={{ flexShrink: 0 }}>
                    {leading}
                </div>
            ) : null}
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{title}</div>
                {(lines ?? []).map((line, i) => (
                    <div key={i} style={{ color: '#6d7175', fontSize: 13, overflowWrap: 'anywhere' }}>
                        {line}
                    </div>
                ))}
            </div>
            {trailing != null ? (
                <div onClick={(e) => e.stopPropagation()} role="presentation" style={{ flexShrink: 0 }}>
                    {trailing}
                </div>
            ) : null}
        </div>
    );
}

/** A vertical list of MobileCards with consistent spacing. */
export function MobileCardList({ children }: { children: ReactNode }) {
    return <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>;
}
