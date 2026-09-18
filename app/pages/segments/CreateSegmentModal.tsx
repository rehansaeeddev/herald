import { useState } from 'react';

import { ApiError } from '../../lib/api';
import { toastError, toastSuccess } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { TextInput } from '../../components/TextInput';
import { useCreateSegment, type CreateCriteria } from './api';

/**
 * Create a segment. The spend field is labelled and validated in the shop's
 * currency, and the raw major-unit amount is sent — the backend converts it with
 * the currency's precision (never a flat ×100), so a JPY "200" isn't 100× off.
 */
export function CreateSegmentModal({ open, currency, onClose }: { open: boolean; currency: string | null; onClose: () => void }) {
    const [name, setName] = useState('');
    const [minOrders, setMinOrders] = useState('');
    const [minSpend, setMinSpend] = useState('');
    const [tag, setTag] = useState('');
    const [spendError, setSpendError] = useState<string | undefined>();
    const create = useCreateSegment();

    function close() {
        setName('');
        setMinOrders('');
        setMinSpend('');
        setTag('');
        setSpendError(undefined);
        onClose();
    }

    async function submit() {
        if (!name.trim()) {
            toastError('Name your segment.');
            return;
        }
        const spend = minSpend.trim();
        if (spend && !/^\d+(\.\d+)?$/.test(spend)) {
            setSpendError('Enter a number, e.g. 200.');
            return;
        }
        setSpendError(undefined);

        const criteria: CreateCriteria = {};
        const orders = Number.parseInt(minOrders, 10);
        if (Number.isFinite(orders) && orders > 0) criteria.min_orders = orders;
        if (spend && Number(spend) > 0) criteria.min_spend = spend;
        if (tag.trim()) criteria.tag = tag.trim();

        try {
            await create.mutateAsync({ name: name.trim(), criteria });
            toastSuccess('Segment created.');
            close();
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t create the segment.');
        }
    }

    return (
        <Modal open={open} onClose={close} heading="Create segment">
            <s-stack direction="block" gap="base">
                <s-text color="subdued">
                    Every segment is opted-in only. Add any of these filters to narrow it — leave them blank for “all opted-in.”
                </s-text>
                <TextInput label="Name" value={name} onChange={setName} placeholder="e.g. VIP buyers" />
                <TextInput label="Minimum orders" value={minOrders} onChange={setMinOrders} type="number" placeholder="e.g. 3" />
                <div>
                    <TextInput
                        label={`Minimum lifetime spend${currency ? ` (${currency})` : ''}`}
                        value={minSpend}
                        onChange={setMinSpend}
                        type="number"
                        placeholder="e.g. 200"
                    />
                    {spendError ? <s-text color="critical">{spendError}</s-text> : null}
                </div>
                <TextInput label="Has tag" value={tag} onChange={setTag} placeholder="e.g. vip" />
                <div>
                    <s-button variant="primary" onClick={submit} loading={create.isPending || undefined}>
                        Create
                    </s-button>
                </div>
            </s-stack>
        </Modal>
    );
}
