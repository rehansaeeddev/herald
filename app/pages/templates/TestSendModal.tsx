import { useState } from 'react';

import { ApiError } from '../../lib/api';
import { toastError, toastSuccess } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { TextInput } from '../../components/TextInput';
import { useTestSend } from './api';

/**
 * Send a real test of an approved template using the merchant's example values.
 * body is the {var: value} map the backend validates against the template's
 * send_spec; buttons is a {index: value} map for dynamic buttons (e.g. coupons).
 */
export function TestSendModal({
    open,
    templateId,
    body,
    buttons,
    onClose,
}: {
    open: boolean;
    templateId: string;
    body: Record<string, string>;
    buttons: Record<string, string>;
    onClose: () => void;
}) {
    const [to, setTo] = useState('');
    const send = useTestSend(templateId);

    async function submit() {
        const trimmed = to.trim();
        if (!trimmed) {
            toastError('Enter a recipient WhatsApp number first.');
            return;
        }
        try {
            await send.mutateAsync({ to: trimmed, body, buttons });
            toastSuccess(`Test sent to ${trimmed}.`);
            setTo('');
            onClose();
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Test send failed.');
        }
    }

    return (
        <Modal open={open} onClose={onClose} heading="Send a test">
            <s-stack direction="block" gap="base">
                <s-paragraph color="subdued">
                    Sends this approved template using your example values. The recipient must be a verified test recipient
                    on your WhatsApp number.
                </s-paragraph>
                <TextInput
                    label="Recipient WhatsApp number"
                    value={to}
                    onChange={setTo}
                    type="tel"
                    placeholder="e.g. 923001234567 (country code, no +)"
                />
                <div>
                    <s-button variant="primary" onClick={submit} loading={send.isPending || undefined}>
                        Send test
                    </s-button>
                </div>
            </s-stack>
        </Modal>
    );
}
