/**
 * Pure form helpers for the settings save bar — no React, so they're unit-tested
 * directly. `changed` powers "only the changed fields are sent"; `isDirty` drives
 * whether the App Bridge save bar shows.
 */

/** The fields of `local` that differ from `base` (shallow compare). */
export function changed<T extends object>(local: T, base: T): Partial<T> {
    const out: Partial<T> = {};
    for (const key of Object.keys(local) as (keyof T)[]) {
        if (local[key] !== base[key]) {
            out[key] = local[key];
        }
    }
    return out;
}

/** True when any field differs from the loaded baseline. */
export function isDirty<T extends object>(local: T, base: T): boolean {
    return Object.keys(changed(local, base)).length > 0;
}

/** Pull inline field errors out of a Laravel 422 body ({ errors: { field: [msg] } }). */
export function fieldErrors(body: unknown): Record<string, string> {
    const errors = (body as { errors?: Record<string, string[]> } | null)?.errors;
    if (!errors) return {};
    const out: Record<string, string> = {};
    for (const [field, messages] of Object.entries(errors)) {
        if (Array.isArray(messages) && messages.length > 0) out[field] = messages[0];
    }
    return out;
}
