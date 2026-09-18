import { MAX_BUTTONS, extractVariables, type TemplateButton } from './constants';

/** The fields the create modal and the editor share (the editor adds header/footer/buttons). */
export interface CoreFields {
    name: string;
    category: string;
    language: string;
    body: string;
}

export interface CoreErrors {
    name?: string;
    body?: string;
}

/**
 * The shared validation both the modal and the editor run, so a merchant hits
 * Meta's rules here instead of discovering them via a rejection days later. The
 * editor layers footer/button rules on top of this.
 */
export function validateCore(fields: CoreFields): CoreErrors {
    const errors: CoreErrors = {};

    const name = fields.name.trim();
    if (!name) {
        errors.name = 'Template name is required.';
    } else if (!/^[a-z0-9_]+$/.test(name)) {
        errors.name = 'Lowercase letters, numbers and underscores only — no spaces or capitals.';
    }

    const body = fields.body;
    if (!body.trim()) {
        errors.body = 'Message body is required.';
    } else if (/^\s*\{\{/.test(body)) {
        // Meta rejects a body that opens with a variable.
        errors.body = 'The body can’t start with a variable — add some text before it.';
    } else if (/\}\}\s*$/.test(body)) {
        errors.body = 'The body can’t end with a variable — add some text after it.';
    } else if (body.length > 1024) {
        errors.body = `Body is too long (${body.length}/1024 characters).`;
    }

    return errors;
}

/** True when the body has at least one {{variable}} — those need example values before submit. */
export function bodyHasVariables(body: string): boolean {
    return extractVariables(body).length > 0;
}

// ---- editor (core + footer/buttons/examples) -------------------------------

export interface FullFields extends CoreFields {
    footer: string;
    buttons: TemplateButton[];
    values: Record<string, string>;
}

export interface FullErrors extends CoreErrors {
    footer?: string;
    buttons?: string;
    examples?: string;
}

/** The rest of Meta's rules the editor enforces up front, so a merchant never
 *  learns them from a rejection: footer ≤60, button text ≤25, button count, and
 *  an example value for every variable. */
export function validateFull(fields: FullFields): FullErrors {
    const errors: FullErrors = { ...validateCore(fields) };

    if (fields.footer.length > 60) {
        errors.footer = `Footer is too long (${fields.footer.length}/60 characters).`;
    }

    if (fields.buttons.length > MAX_BUTTONS) {
        errors.buttons = `Too many buttons (max ${MAX_BUTTONS}).`;
    } else if (fields.buttons.some((button) => button.text.trim().length > 25)) {
        errors.buttons = 'Button text must be 25 characters or fewer.';
    } else if (fields.buttons.some((button) => button.text.trim().length === 0)) {
        errors.buttons = 'Every button needs text.';
    }

    const missing = extractVariables(fields.body).filter((variable) => !(fields.values[variable] ?? '').trim());
    if (missing.length) {
        errors.examples = `Add an example value for: ${missing.join(', ')}.`;
    }

    return errors;
}

export function hasErrors(errors: FullErrors): boolean {
    return Boolean(errors.name || errors.body || errors.footer || errors.buttons || errors.examples);
}
