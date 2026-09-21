import { useEffect, useState } from 'react';

import { Modal } from '../../components/Modal';

/**
 * Marking contacts subscribed asserts you have proof they opted in — the backend
 * refuses it without confirm_consent. Marking hundreds without a record is the
 * fastest way to wreck a number's quality rating, and the thing Meta asks about,
 * so the checkbox is a statement the merchant makes, not a formality.
 */
export function ConsentAttestModal({
    open,
    count,
    pending,
    onConfirm,
    onClose,
}: {
    open: boolean;
    count: number;
    pending: boolean;
    onConfirm: () => void;
    onClose: () => void;
}) {
    const [checked, setChecked] = useState(false);

    useEffect(() => {
        if (!open) setChecked(false);
    }, [open]);

    return (
        <Modal open={open} onClose={onClose} heading={`Mark ${count} contact${count === 1 ? '' : 's'} subscribed?`}>
            <s-stack direction="block" gap="base">
                <s-paragraph>
                    Only mark contacts subscribed if you have a record that they opted in to WhatsApp marketing. Meta can
                    ask for proof, and marking contacts without it puts your number’s quality rating at risk.
                </s-paragraph>
                <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', cursor: 'pointer' }}>
                    <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.currentTarget.checked)} style={{ marginTop: 3 }} />
                    <s-text>
                        I confirm these {count} contact{count === 1 ? '' : 's'} opted in to receive WhatsApp marketing from
                        this store.
                    </s-text>
                </label>
                <s-stack direction="inline" justifyContent="end" gap="small">
                    <s-button variant="tertiary" onClick={onClose}>
                        Cancel
                    </s-button>
                    <s-button variant="primary" onClick={onConfirm} disabled={!checked || undefined} loading={pending || undefined}>
                        Mark subscribed
                    </s-button>
                </s-stack>
            </s-stack>
        </Modal>
    );
}
