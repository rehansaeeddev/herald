import type { CSSProperties } from 'react';

/**
 * A controlled dropdown. Polaris ships no reliable `<s-select>` we can lean on, so
 * this is a native <select> styled to sit next to the `s-*` inputs — a real DOM
 * element, so React's value/onChange work directly (no imperative bridge).
 */
const boxStyle: CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 32,
    padding: '6px 8px',
    borderRadius: 8,
    border: '1px solid var(--p-color-input-border, #8a8a8a)',
    background: 'var(--p-color-input-bg-surface, #fff)',
    color: 'inherit',
    font: 'inherit',
};

export function Select({
    label,
    value,
    onChange,
    options,
    labelHidden,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    options: Array<{ value: string; label: string }>;
    labelHidden?: boolean;
}) {
    return (
        <label style={{ display: 'block' }}>
            {labelHidden ? null : <span style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>{label}</span>}
            <select
                aria-label={labelHidden ? label : undefined}
                value={value}
                onChange={(event) => onChange(event.currentTarget.value)}
                style={boxStyle}
            >
                {options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        </label>
    );
}
