import { useState } from 'react';

import { ApiError } from '../../lib/api';
import { toastError, toastSuccess } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { Select } from '../../components/Select';
import { TextInput } from '../../components/TextInput';
import { useSegments } from '../../lib/hooks/useSegments';
import { useCreateCampaign, type Campaign } from './api';

/**
 * Create a draft campaign: a name + who it targets (all opted-in, or a segment).
 * The template and its variable mapping are chosen later, when you send it.
 */
export function CreateCampaignModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (campaign: Campaign) => void }) {
    const segments = useSegments();
    const create = useCreateCampaign();
    const [name, setName] = useState('');
    const [segmentId, setSegmentId] = useState('');

    function close() {
        setName('');
        setSegmentId('');
        onClose();
    }

    async function submit() {
        if (!name.trim()) {
            toastError('Name your campaign.');
            return;
        }
        try {
            const campaign = await create.mutateAsync({
                name: name.trim(),
                segment_id: segmentId ? Number(segmentId) : null,
            });
            toastSuccess('Draft campaign created.');
            onCreated(campaign);
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t create the campaign.');
        }
    }

    const audienceOptions = [
        { value: '', label: 'All opted-in contacts' },
        ...(segments.data ?? []).map((segment) => ({
            value: String(segment.id),
            label: `${segment.name} (${segment.member_count.toLocaleString()})`,
        })),
    ];

    return (
        <Modal open={open} onClose={close} heading="Create campaign">
            <s-stack direction="block" gap="base">
                <s-text color="subdued">
                    Name your broadcast and choose who it targets. You’ll pick the template and fill its variables when you send it.
                </s-text>
                <TextInput label="Campaign name" value={name} onChange={setName} placeholder="e.g. Eid sale · 20% off" />
                <Select label="Audience" value={segmentId} onChange={setSegmentId} options={audienceOptions} />
                <s-text color="subdued">
                    Campaigns only send to contacts with a documented opt-in — everyone else is skipped to protect your WhatsApp quality rating.
                </s-text>
                <div>
                    <s-button variant="primary" onClick={submit} loading={create.isPending || undefined}>
                        Create draft
                    </s-button>
                </div>
            </s-stack>
        </Modal>
    );
}
