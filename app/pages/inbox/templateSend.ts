import type { TemplateSendSpec } from './api';

/**
 * Collect and build the parameters a template send needs, from its send_spec.
 * Mirrors the old lib/template-send but outputs the WhatsApp `components` array
 * the reply endpoint passes straight to Meta (so params always match the
 * template — Meta error 132012 otherwise).
 */
export interface ParamValues {
    headerMedia: string;
    headerText: string;
    body: Record<string, string>;
    buttons: Record<number, string>;
}

const MEDIA_HEADERS = ['IMAGE', 'VIDEO', 'DOCUMENT'];

/** Prefill body vars from the template's sample values + the customer's name. */
export function initParamValues(
    spec: TemplateSendSpec | undefined,
    sampleValues: Record<string, string> = {},
    customerName?: string | null,
): ParamValues {
    const body: Record<string, string> = {};
    for (const variable of spec?.body_vars ?? []) {
        const nameLike = /name|first/i.test(variable) && customerName;
        body[variable] = nameLike ? customerName! : sampleValues[variable] ?? '';
    }
    return { headerMedia: '', headerText: '', body, buttons: {} };
}

/** True when every param the template requires has a value. */
export function paramsComplete(spec: TemplateSendSpec | undefined, values: ParamValues): boolean {
    if (!spec) return true;
    if (MEDIA_HEADERS.includes(spec.header_format) && !values.headerMedia.trim()) return false;
    if (spec.header_has_var && !values.headerText.trim()) return false;
    for (const variable of spec.body_vars) if (!(values.body[variable] ?? '').trim()) return false;
    for (const button of spec.buttons) if (button.needs_param && !(values.buttons[button.index] ?? '').trim()) return false;
    return true;
}

/** True when the template needs no input at all — send it straight away. */
export function hasNoParams(spec: TemplateSendSpec | undefined): boolean {
    if (!spec) return true;
    return (
        !MEDIA_HEADERS.includes(spec.header_format) &&
        !spec.header_has_var &&
        spec.body_vars.length === 0 &&
        !spec.buttons.some((button) => button.needs_param)
    );
}

/** Build the WhatsApp `components` array for template.components. */
export function buildTemplateComponents(spec: TemplateSendSpec | undefined, values: ParamValues): unknown[] {
    if (!spec) return [];
    const components: unknown[] = [];

    const format = spec.header_format;
    if (MEDIA_HEADERS.includes(format)) {
        const kind = format.toLowerCase(); // image | video | document
        components.push({ type: 'header', parameters: [{ type: kind, [kind]: { link: values.headerMedia } }] });
    } else if (format === 'TEXT' && spec.header_has_var) {
        components.push({ type: 'header', parameters: [{ type: 'text', text: values.headerText }] });
    }

    if (spec.body_vars.length) {
        components.push({
            type: 'body',
            parameters: spec.body_vars.map((variable) => ({ type: 'text', text: values.body[variable] ?? '' })),
        });
    }

    for (const button of spec.buttons) {
        const value = values.buttons[button.index] ?? '';
        if (button.needs_param === 'coupon') {
            components.push({
                type: 'button',
                sub_type: 'copy_code',
                index: String(button.index),
                parameters: [{ type: 'coupon_code', coupon_code: value }],
            });
        } else if (button.needs_param === 'url_suffix') {
            components.push({
                type: 'button',
                sub_type: 'url',
                index: String(button.index),
                parameters: [{ type: 'text', text: value }],
            });
        }
    }

    return components;
}
