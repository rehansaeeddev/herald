import type { CSSProperties } from 'react';

import { Select } from '../../components/Select';
import { TextInput } from '../../components/TextInput';
import { useIsMobile } from '../../lib/responsive';
import { CATEGORY_OPTIONS, LANGUAGE_OPTIONS, extractVariables } from './constants';
import type { CoreErrors, CoreFields } from './validation';

const textareaStyle: CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 120,
    padding: 8,
    borderRadius: 8,
    border: '1px solid var(--p-color-input-border, #8a8a8a)',
    background: 'var(--p-color-input-bg-surface, #fff)',
    color: 'inherit',
    font: 'inherit',
    resize: 'vertical',
};

/**
 * The name/category/language/body fields shared by the create modal and the
 * editor — one set of components, one validation schema (D1), so the two forms
 * can't drift. The editor wraps these and adds header/footer/buttons/examples.
 */
export function TemplateCoreFields({
    values,
    onChange,
    errors,
}: {
    values: CoreFields;
    onChange: (patch: Partial<CoreFields>) => void;
    errors: CoreErrors;
}) {
    const vars = extractVariables(values.body);
    const isMobile = useIsMobile();

    return (
        <s-stack direction="block" gap="base">
            <div>
                <TextInput
                    label="Template name"
                    value={values.name}
                    onChange={(name) => onChange({ name })}
                    placeholder="lowercase_snake_case"
                    details="Must be unique across your WhatsApp account. No spaces, no capitals."
                />
                {errors.name ? <s-text color="critical">{errors.name}</s-text> : null}
            </div>

            <s-grid gridTemplateColumns={isMobile ? '1fr' : '1fr 1fr'} gap="base">
                <Select label="Category" value={values.category} onChange={(category) => onChange({ category })} options={CATEGORY_OPTIONS} />
                <Select label="Language" value={values.language} onChange={(language) => onChange({ language })} options={LANGUAGE_OPTIONS} />
            </s-grid>

            <div>
                <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Message body</label>
                <textarea
                    value={values.body}
                    onChange={(event) => onChange({ body: event.currentTarget.value })}
                    placeholder="Hi {{first_name}}, your order {{order_number}} is on its way."
                    style={textareaStyle}
                />
                {errors.body ? (
                    <s-text color="critical">{errors.body}</s-text>
                ) : (
                    <s-text color="subdued">
                        Wrap variables in double braces, e.g. {'{{first_name}}'}.
                        {vars.length ? ` ${vars.length} variable${vars.length === 1 ? '' : 's'}: ${vars.join(', ')}.` : ''}
                    </s-text>
                )}
            </div>
        </s-stack>
    );
}
