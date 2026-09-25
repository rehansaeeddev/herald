import type { CSSProperties, ReactNode } from 'react';

/**
 * A filter / action row that lays out inline and wraps onto more lines when the
 * screen is too narrow (responsive Group 3). It replaces the `s-stack
 * direction="inline"` rows whose children used to overflow horizontally on
 * phones — status tabs, a search + sort row, a bulk-action bar.
 *
 * The wrap is pure CSS (no breakpoint): give one child `flex: 1 1 240px` (e.g. a
 * search field) and it takes the full first line on a phone, pushing the rest to
 * wrap below, while still sharing the row inline on a wide screen.
 */
export function Toolbar({
    children,
    align = 'center',
    justify,
    gap = 12,
    style,
}: {
    children: ReactNode;
    align?: CSSProperties['alignItems'];
    justify?: CSSProperties['justifyContent'];
    gap?: number;
    style?: CSSProperties;
}) {
    return (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: align, justifyContent: justify, gap, ...style }}>
            {children}
        </div>
    );
}
