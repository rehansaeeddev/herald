import { useState } from 'react';

import { ApiError } from '../../lib/api';
import { SUPPORTED_TRIGGERS, TRIGGER_LABELS, type Automation, type SupportedTrigger } from '../../lib/endpoints/automations';
import { toastError, toastSuccess } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { Select } from '../../components/Select';
import { TextInput } from '../../components/TextInput';
import { useApprovedTemplates, useCreateAutomation } from './api';

const CHOOSE_LATER = '';

/**
 * Create an automation draft: a name, a trigger (only the three the backend
 * fires), and — optionally — a first template. Picking one makes it step 1;
 * "choose later" leaves the sequence empty to build in the editor. Creating opens
 * the builder route.
 */
export function CreateAutomationModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (a: Automation) => void }) {
    const templates = useApprovedTemplates();
    const create = useCreateAutomation();
    const [name, setName] = useState('');
    const [trigger, setTrigger] = useState<SupportedTrigger>('order_placed');
    const [template, setTemplate] = useState(CHOOSE_LATER);

    function close() {
        setName('');
        setTrigger('order_placed');
        setTemplate(CHOOSE_LATER);
        onClose();
    }

    async function submit() {
        if (!name.trim()) {
            toastError('Name your automation.');
            return;
        }
        try {
            const a = await create.mutateAsync({
                name: name.trim(),
                trigger,
                steps: template ? [{ template_name: template, delay_minutes: 0 }] : undefined,
            });
            toastSuccess('Draft automation created.');
            onCreated(a);
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t create the automation.');
        }
    }

    const templateOptions = [
        { value: CHOOSE_LATER, label: '— choose later —' },
        ...(templates.data ?? []).map((t) => ({ value: t.name, label: `${t.name} · ${t.language}` })),
    ];

    return (
        <Modal open={open} onClose={close} heading="Create automation">
            <s-stack direction="block" gap="base">
                <s-text color="subdued">Choose what triggers it and, if you like, the first message to send. You’ll build the full sequence next.</s-text>
                <TextInput label="Name" value={name} onChange={setName} placeholder="e.g. Order confirmation" />
                <Select
                    label="When this happens"
                    value={trigger}
                    onChange={(v) => setTrigger(v as SupportedTrigger)}
                    options={SUPPORTED_TRIGGERS.map((t) => ({ value: t, label: TRIGGER_LABELS[t] }))}
                />
                <Select label="Template to send (optional)" value={template} onChange={setTemplate} options={templateOptions} />
                <div>
                    <s-button variant="primary" onClick={submit} loading={create.isPending || undefined}>Create draft</s-button>
                </div>
            </s-stack>
        </Modal>
    );
}
