import { describe, expect, it } from 'vitest';

import { changed, fieldErrors, isDirty } from './form';

describe('changed', () => {
    it('returns only the fields that differ', () => {
        const base = { allow_utility: true, quiet_hours: null as string | null, message_expiry_hours: 24 };
        const local = { allow_utility: false, quiet_hours: null as string | null, message_expiry_hours: 24 };
        expect(changed(local, base)).toEqual({ allow_utility: false });
    });

    it('is empty when nothing changed', () => {
        const base = { require_opt_in: true };
        expect(changed({ require_opt_in: true }, base)).toEqual({});
    });
});

describe('isDirty', () => {
    it('tracks whether any field differs', () => {
        expect(isDirty({ a: 1 }, { a: 1 })).toBe(false);
        expect(isDirty({ a: 2 }, { a: 1 })).toBe(true);
    });
});

describe('fieldErrors', () => {
    it('flattens a Laravel 422 body to field → first message', () => {
        expect(fieldErrors({ errors: { quiet_hours: ['Bad window.'], message_expiry_hours: ['1–72.'] } })).toEqual({
            quiet_hours: 'Bad window.',
            message_expiry_hours: '1–72.',
        });
    });

    it('is empty for a non-validation body', () => {
        expect(fieldErrors({ code: 'not_connected' })).toEqual({});
        expect(fieldErrors(null)).toEqual({});
    });
});
