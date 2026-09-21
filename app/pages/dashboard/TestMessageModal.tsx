import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';

import { ApiError, newIdempotencyKey } from '../../lib/api';
import { sendTestMessage } from '../../lib/endpoints/connection';
import { toastError, toastSuccess } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { TextInput } from '../../components/TextInput';

// Verbatim from the Connection page's test-message tool — same endpoint, so the
// same words the merchant already trusts.
const HELPER_TEXT =
    'Fires the pre-approved hello_world template to confirm sending works end to end. On a test number, the recipient must be one of the numbers you verified in Meta.';

/**
 * Send-a-test-message modal, opened from the Dashboard's primary action. It sends
 * for real via /whatsapp/test-message (the same endpoint the Connection page uses)
 * — the original just fired a toast that claimed a message was queued when nothing
 * was. When WhatsApp isn't connected there's nothing to test, so the modal says so
 * and routes to Connection rather than pretending.
 */
export function TestMessageModal({
    open,
    connected,
    onClose,
}: {
    open: boolean;
    connected: boolean;
    onClose: () => void;
}) {
    const [to, setTo] = useState('');

    const send = useMutation({
        mutationFn: (vars: { to: string; client_message_id: string }) => sendTestMessage(vars),
        onSuccess: (_result, vars) => {
            toastSuccess(`Test message sent to ${vars.to}.`);
            setTo('');
            onClose();
        },
        onError: (e) => toastError(e instanceof ApiError ? e.message : 'Send failed.'),
    });

    function submit() {
        const trimmed = to.trim();
        if (!trimmed) {
            toastError('Enter a recipient WhatsApp number first.');
            return;
        }
        // One key per click; the button disables while sending, and a transport
        // retry reuses this key, so a message can't be sent twice.
        send.mutate({ to: trimmed, client_message_id: newIdempotencyKey() });
    }

    return (
        <Modal open={open} onClose={onClose} heading="Send a test message">
            {connected ? (
                <s-stack direction="block" gap="base">
                    <s-paragraph color="subdued">{HELPER_TEXT}</s-paragraph>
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
            ) : (
                <s-stack direction="block" gap="base">
                    <s-paragraph color="subdued">
                        WhatsApp isn&apos;t connected yet, so there&apos;s nothing to test. Connect your WhatsApp Business
                        account first — then you can send a test from here.
                    </s-paragraph>
                    <div>
                        <s-button variant="primary" href="/app/connection">
                            Go to Connection
                        </s-button>
                    </div>
                </s-stack>
            )}
        </Modal>
    );
}
