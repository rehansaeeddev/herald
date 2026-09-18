import type { CSSProperties } from 'react';

/** The fixed-height WhatsApp shell: list | thread | context, each a pane. */
export const PANE_STYLE: CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    width: '100%',
    minHeight: 0,
    background: 'var(--p-color-bg-surface, #ffffff)',
    border: '1px solid var(--p-color-border, #e1e1e1)',
    borderRadius: 12,
    overflow: 'hidden',
};

export const SCROLL_STYLE: CSSProperties = { flex: 1, overflowY: 'auto', minHeight: 0 };

export const PANE_HEADER_STYLE: CSSProperties = {
    padding: 16,
    borderBottom: '1px solid var(--p-color-border, #e1e1e1)',
};

/** Herald's own empty-state illustration (served from the frontend build). */
export const EMPTY_ILLUSTRATION = '/frontend/empty-state.svg';
