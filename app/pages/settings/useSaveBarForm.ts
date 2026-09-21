import { useEffect, useState, type FormEvent } from 'react';

import { ApiError } from '../../lib/api';
import { toastError, toastSuccess } from '../../lib/toast';
import { changed, fieldErrors, isDirty } from './form';

/**
 * Drives one settings-category form for the App Bridge contextual save bar. The
 * form is `<form data-save-bar>`: App Bridge shows the bar when it's dirty, Save
 * requestSubmits it (→ onSubmit) and Discard resets it (→ onReset). We send only
 * the changed fields and surface the API's inline validation errors.
 */
export function useSaveBarForm<T extends object>(
    baseline: T,
    persist: (fields: Partial<T>) => Promise<unknown>,
) {
    const [local, setLocal] = useState<T>(baseline);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [saving, setSaving] = useState(false);

    // Re-seed when the loaded baseline changes (initial load + after a save, when
    // the cache is updated with the saved group → the form goes clean).
    useEffect(() => {
        setLocal(baseline);
        setErrors({});
    }, [baseline]);

    const dirty = isDirty(local, baseline);

    function setField<K extends keyof T>(key: K, value: T[K]): void {
        setLocal((prev) => ({ ...prev, [key]: value }));
        setErrors((prev) => {
            if (!(String(key) in prev)) return prev;
            const next = { ...prev };
            delete next[String(key)];
            return next;
        });
    }

    async function onSubmit(event: FormEvent): Promise<void> {
        event.preventDefault();
        const diff = changed(local, baseline);
        if (Object.keys(diff).length === 0) return;
        setSaving(true);
        try {
            await persist(diff);
            setErrors({});
            toastSuccess('Settings saved.');
        } catch (error) {
            if (error instanceof ApiError && error.status === 422) {
                setErrors(fieldErrors(error.body));
            } else {
                toastError(error instanceof ApiError ? error.message : 'Couldn’t save your settings.');
            }
        } finally {
            setSaving(false);
        }
    }

    function onReset(event: FormEvent): void {
        event.preventDefault();
        setLocal(baseline);
        setErrors({});
    }

    return { local, setField, dirty, errors, saving, onSubmit, onReset };
}
