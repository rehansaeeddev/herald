import { useState } from 'react';
import { useNavigate } from 'react-router';

import { ApiError } from '../../lib/api';
import { toastError, toastSuccess } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { useCreateTemplate } from './api';
import { TemplateCoreFields } from './TemplateCoreFields';
import { bodyHasVariables, validateCore, type CoreErrors, type CoreFields } from './validation';

const EMPTY: CoreFields = { name: '', category: 'marketing', language: 'en_US', body: '' };

/**
 * Quick create for a plain text template (D1). It shares its fields + validation
 * with the editor. The one rule: a body with variables can't be submitted from
 * here — Meta rejects a template with no examples, and examples live in the editor
 * — so "Submit for review" saves a draft and opens the editor to finish it, rather
 * than failing at Meta.
 */
export function CreateTemplateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
    const navigate = useNavigate();
    const [fields, setFields] = useState<CoreFields>(EMPTY);
    const [errors, setErrors] = useState<CoreErrors>({});
    const create = useCreateTemplate();

    function patch(part: Partial<CoreFields>) {
        setFields((current) => ({ ...current, ...part }));
    }

    function close() {
        setFields(EMPTY);
        setErrors({});
        onClose();
    }

    function invalid(): boolean {
        const found = validateCore(fields);
        setErrors(found);
        return Boolean(found.name || found.body);
    }

    async function saveDraft() {
        if (invalid()) return;
        try {
            await create.mutateAsync({ ...fields, name: fields.name.trim() });
            toastSuccess('Draft saved.');
            close();
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t save the draft.');
        }
    }

    async function submit() {
        if (invalid()) return;
        const name = fields.name.trim();

        if (bodyHasVariables(fields.body)) {
            // Save the draft, then hand off to the editor to add the examples Meta needs.
            try {
                const { template } = await create.mutateAsync({ ...fields, name });
                toastSuccess('Saved as a draft — add an example for each variable, then submit.');
                close();
                navigate(`/templates/${template.id}?needs=examples`);
            } catch (error) {
                toastError(error instanceof ApiError ? error.message : 'Couldn’t save the draft.');
            }
            return;
        }

        try {
            await create.mutateAsync({ ...fields, name, mode: 'submit' });
            toastSuccess(`“${name}” submitted to Meta for review.`);
            close();
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t submit the template.');
        }
    }

    return (
        <Modal open={open} onClose={close} heading="Create template" width={620}>
            <s-stack direction="block" gap="base">
                <TemplateCoreFields values={fields} onChange={patch} errors={errors} />
                <s-text color="subdued">Need a header, footer, buttons or example values? Save a draft and the editor has them.</s-text>
                <s-stack direction="inline" justifyContent="end" gap="small">
                    <s-button variant="tertiary" onClick={saveDraft} loading={create.isPending || undefined}>
                        Save as draft
                    </s-button>
                    <s-button variant="primary" onClick={submit} loading={create.isPending || undefined}>
                        Submit for review
                    </s-button>
                </s-stack>
            </s-stack>
        </Modal>
    );
}
