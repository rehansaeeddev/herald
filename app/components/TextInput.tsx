import { useEffect, useRef } from 'react';

/**
 * A controlled `s-text-field`. Web-component inputs don't map cleanly to React's
 * onChange, so we drive it imperatively: read `.value` on the native input event,
 * and push external value changes back onto the element.
 */
export function TextInput({
    label,
    value,
    onChange,
    placeholder,
    details,
    type,
    labelHidden,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    details?: string;
    type?: string;
    labelHidden?: boolean;
}) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ref = useRef<any>(null);
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const handler = () => onChangeRef.current(el.value ?? '');
        el.addEventListener('input', handler);
        return () => el.removeEventListener('input', handler);
    }, []);

    useEffect(() => {
        const el = ref.current;
        if (el && el.value !== value) el.value = value;
    }, [value]);

    return (
        <s-text-field
            ref={ref}
            label={label}
            placeholder={placeholder}
            details={details}
            type={type}
            labelAccessibilityVisibility={labelHidden ? 'exclusive' : undefined}
        />
    );
}
