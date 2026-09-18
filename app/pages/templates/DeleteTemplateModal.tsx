import { Modal } from '../../components/Modal';

export type DeleteWarning =
    | { code: 'template_in_use'; used_by: { automations: string[]; campaigns: string[] } }
    | { code: 'template_shared'; shops: string[] };

function names(list: string[], limit = 3): string {
    if (list.length <= limit) return list.join(', ');
    return `${list.slice(0, limit).join(', ')} +${list.length - limit} more`;
}

/**
 * Single-template delete confirm. It shows EVERY reason the backend returned in
 * the one 409 (template_delete_confirm) — used-by automations/campaigns (by name)
 * and sharing across the WABA — so a single confirm is honest. Confirm sends
 * confirm=1; the backend then detaches the references.
 */
export function DeleteTemplateModal({
    open,
    name,
    warnings,
    deleting,
    onConfirm,
    onClose,
}: {
    open: boolean;
    name: string;
    warnings: DeleteWarning[];
    deleting: boolean;
    onConfirm: () => void;
    onClose: () => void;
}) {
    return (
        <Modal open={open} onClose={onClose} heading={`Delete “${name}”?`}>
            <s-stack direction="block" gap="base">
                <s-paragraph>
                    This removes the template from your WhatsApp account for every language. This can’t be undone.
                </s-paragraph>

                {warnings.map((warning, index) => {
                    if (warning.code === 'template_in_use') {
                        const { automations, campaigns } = warning.used_by;
                        const parts = [
                            automations.length ? `${automations.length} automation${automations.length === 1 ? '' : 's'} (${names(automations)})` : '',
                            campaigns.length ? `${campaigns.length} campaign${campaigns.length === 1 ? '' : 's'} (${names(campaigns)})` : '',
                        ].filter(Boolean);
                        return (
                            <s-banner key={index} tone="warning">
                                <s-paragraph>
                                    Used by {parts.join(' and ')}. Deleting will pause those automations and cancel their queued sends.
                                </s-paragraph>
                            </s-banner>
                        );
                    }
                    return (
                        <s-banner key={index} tone="warning">
                            <s-paragraph>
                                Also used by another store on this WhatsApp account ({names(warning.shops)}) — deleting removes it for them too.
                            </s-paragraph>
                        </s-banner>
                    );
                })}

                <s-stack direction="inline" justifyContent="end" gap="small">
                    <s-button variant="tertiary" onClick={onClose}>
                        Cancel
                    </s-button>
                    <s-button variant="primary" tone="critical" onClick={onConfirm} loading={deleting || undefined}>
                        {warnings.length ? 'Delete anyway' : 'Delete'}
                    </s-button>
                </s-stack>
            </s-stack>
        </Modal>
    );
}
