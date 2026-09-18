import { ApiError } from '../../lib/api';
import { toastError, toastSuccess } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { useDeleteTemplate, type ApiTemplate } from './api';

function usedCount(template: ApiTemplate): number {
    return template.used_by.automations.length + template.used_by.campaigns.length;
}

/**
 * Bulk-delete confirm. It warns — from the used_by we already fetched — which of
 * the selected templates are live, so the merchant sees the consequence before
 * confirming. On confirm it deletes each with confirm=1 (the backend then pauses
 * the referencing automations and cancels their queued sends).
 */
export function BulkDeleteModal({
    open,
    templates,
    onClose,
    onDone,
}: {
    open: boolean;
    templates: ApiTemplate[];
    onClose: () => void;
    onDone: () => void;
}) {
    const del = useDeleteTemplate();
    const count = templates.length;
    const inUse = templates.filter((template) => usedCount(template) > 0);

    async function confirm() {
        try {
            for (const template of templates) {
                await del.mutateAsync({ id: template.id, confirm: true });
            }
            toastSuccess(`Deleted ${count} template${count === 1 ? '' : 's'}.`);
            onDone();
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Some templates couldn’t be deleted.');
        }
    }

    return (
        <Modal open={open} onClose={onClose} heading={`Delete ${count} template${count === 1 ? '' : 's'}?`}>
            <s-stack direction="block" gap="base">
                <s-paragraph>
                    This removes {count === 1 ? 'the template' : 'these templates'} from your WhatsApp account for every
                    language. This can’t be undone.
                </s-paragraph>

                {inUse.length ? (
                    <s-banner tone="warning">
                        <s-paragraph>
                            {inUse.length} of {count === 1 ? 'these' : 'these'}{' '}
                            {inUse.length === 1 ? 'is' : 'are'} used by automations or campaigns — deleting will pause
                            those automations and cancel their queued sends.
                        </s-paragraph>
                    </s-banner>
                ) : null}

                <s-stack direction="inline" justifyContent="end" gap="small">
                    <s-button variant="tertiary" onClick={onClose}>
                        Cancel
                    </s-button>
                    <s-button variant="primary" tone="critical" onClick={confirm} loading={del.isPending || undefined}>
                        Delete
                    </s-button>
                </s-stack>
            </s-stack>
        </Modal>
    );
}
