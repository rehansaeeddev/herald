import { TextInput } from '../../components/TextInput';
import type { TemplateSendSpec } from './api';
import type { ParamValues } from './templateSend';

/**
 * Renders exactly the parameter inputs a template requires — media-header URL,
 * text-header value, body variables, per-button params — driven by its send_spec.
 * Ported from the old TemplateParamFields (Polaris → web components).
 */
export function TemplateParamFields({
    spec,
    values,
    onChange,
}: {
    spec: TemplateSendSpec | undefined;
    values: ParamValues;
    onChange: (next: ParamValues) => void;
}) {
    if (!spec) return null;

    const isMediaHeader = ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(spec.header_format);
    const hasFields =
        isMediaHeader || spec.header_has_var || spec.body_vars.length > 0 || spec.buttons.some((b) => b.needs_param);
    if (!hasFields) return null;

    return (
        <s-stack direction="block" gap="small-200">
            <s-text color="subdued">Fill the template’s content:</s-text>

            {isMediaHeader ? (
                <TextInput
                    label={`Header ${spec.header_format.toLowerCase()} URL`}
                    value={values.headerMedia}
                    onChange={(v) => onChange({ ...values, headerMedia: v })}
                    placeholder="https://…/image.jpg"
                    details="A public link to the header media."
                />
            ) : null}

            {spec.header_has_var ? (
                <TextInput
                    label="Header text"
                    value={values.headerText}
                    onChange={(v) => onChange({ ...values, headerText: v })}
                />
            ) : null}

            {spec.body_vars.map((variable) => (
                <TextInput
                    key={variable}
                    label={`{{${variable}}}`}
                    value={values.body[variable] ?? ''}
                    onChange={(v) => onChange({ ...values, body: { ...values.body, [variable]: v } })}
                />
            ))}

            {spec.buttons
                .filter((b) => b.needs_param)
                .map((b) => (
                    <TextInput
                        key={b.index}
                        label={b.needs_param === 'coupon' ? 'Coupon code (button)' : 'Button URL suffix'}
                        value={values.buttons[b.index] ?? ''}
                        onChange={(v) => onChange({ ...values, buttons: { ...values.buttons, [b.index]: v } })}
                        placeholder={b.needs_param === 'coupon' ? 'e.g. SAVE10' : 'e.g. summer-sale'}
                    />
                ))}
        </s-stack>
    );
}
