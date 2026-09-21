import { type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router';

const border = '1px solid var(--p-color-border, #e1e1e1)';

/** A settings card: heading + one line of subdued description, then content. */
export function SettingCard({ heading, description, children }: { heading: string; description?: string; children: ReactNode }) {
    return (
        <s-section heading={heading}>
            <s-stack direction="block" gap="base">
                {description ? <s-text color="subdued">{description}</s-text> : null}
                {children}
            </s-stack>
        </s-section>
    );
}

/** A bordered group of rows (icon · title · subtitle · chevron). */
export function Rows({ children }: { children: ReactNode }) {
    return <div style={{ border, borderRadius: 10, overflow: 'hidden' }}>{children}</div>;
}

/**
 * One row. Chevron rows navigate: `to` for a Herald SPA route, `href` for an
 * external target (e.g. shopify://). Non-clickable rows omit both.
 */
export function Row({
    icon,
    title,
    subtitle,
    to,
    href,
    divider = true,
}: {
    icon?: string;
    title: string;
    subtitle?: string;
    to?: string;
    href?: string;
    divider?: boolean;
}) {
    const navigate = useNavigate();
    const clickable = Boolean(to || href);

    const inner = (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', width: '100%', boxSizing: 'border-box' }}>
            {icon ? <s-icon type={icon} /> : null}
            <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                <div style={{ fontWeight: 600 }}>{title}</div>
                {subtitle ? <div style={{ color: '#6d7175', fontSize: 13 }}>{subtitle}</div> : null}
            </div>
            {clickable ? <s-icon type="chevron-right" tone="subdued" /> : null}
        </div>
    );

    const rowStyle: CSSProperties = { borderBottom: divider ? border : undefined, background: 'transparent' };

    if (href) {
        return (
            <a href={href} style={{ ...rowStyle, display: 'block', textDecoration: 'none', color: 'inherit' }}>
                {inner}
            </a>
        );
    }
    if (to) {
        return (
            <button type="button" onClick={() => navigate(to)} style={{ ...rowStyle, all: 'unset', display: 'block', cursor: 'pointer', width: '100%' }}>
                {inner}
            </button>
        );
    }
    return <div style={rowStyle}>{inner}</div>;
}

/** The grey footer band inside a card — a note plus an optional link. */
export function FooterBand({ note, linkLabel, href }: { note: string; linkLabel?: string; href?: string }) {
    return (
        <div
            style={{
                margin: '4px -16px -16px',
                padding: '12px 16px',
                borderTop: border,
                background: 'var(--p-color-bg-surface-secondary, #f6f6f7)',
                fontSize: 13,
                color: '#6d7175',
            }}
        >
            {note}{' '}
            {linkLabel && href ? (
                <a href={href} style={{ color: 'var(--p-color-text-emphasis, #005bd3)' }}>
                    {linkLabel}
                </a>
            ) : null}
        </div>
    );
}

/** A checkbox setting: title + helper text. */
export function Toggle({
    label,
    help,
    checked,
    onChange,
}: {
    label: string;
    help?: string;
    checked: boolean;
    onChange: (value: boolean) => void;
}) {
    return (
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
            <input type="checkbox" checked={checked} onChange={(event) => onChange(event.currentTarget.checked)} style={{ marginTop: 3 }} />
            <span>
                <span style={{ fontWeight: 600, display: 'block' }}>{label}</span>
                {help ? <span style={{ color: '#6d7175', fontSize: 13 }}>{help}</span> : null}
            </span>
        </label>
    );
}

/** A read-only "label: value" line, for General / WhatsApp. */
export function InfoRow({ label, value }: { label: string; value: string }) {
    return (
        <s-stack direction="inline" justifyContent="space-between" gap="base">
            <s-text color="subdued">{label}</s-text>
            <s-text>{value}</s-text>
        </s-stack>
    );
}

export function FieldError({ message }: { message?: string }) {
    if (!message) return null;
    return <s-text color="critical">{message}</s-text>;
}
