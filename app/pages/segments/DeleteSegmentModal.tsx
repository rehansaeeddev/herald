import { ApiError } from '../../lib/api';
import { toastError, toastSuccess } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { useDeleteSegment, type Segment } from './api';

function names(list: string[]): string {
    return list.length <= 3 ? list.join(', ') : `${list.slice(0, 3).join(', ')} +${list.length - 3} more`;
}

/**
 * Delete confirm. Deleting a segment nulls the FK on any campaign targeting it, so
 * an unsent campaign silently broadens to ALL subscribed contacts — the merchant
 * would find that out from their WhatsApp bill. So we name those campaigns first.
 */
export function DeleteSegmentModal({
    segment,
    onClose,
    onDone,
}: {
    segment: Segment | null;
    onClose: () => void;
    onDone: () => void;
}) {
    const del = useDeleteSegment();
    const campaigns = segment?.used_by_campaigns ?? [];

    async function confirm() {
        if (!segment) return;
        try {
            await del.mutateAsync(segment.id);
            toastSuccess('Segment deleted.');
            onDone();
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t delete the segment.');
        }
    }

    return (
        <Modal open={segment !== null} onClose={onClose} heading={segment ? `Delete “${segment.name}”?` : ''}>
            {segment ? (
                <s-stack direction="block" gap="base">
                    <s-paragraph>This removes the segment. It can’t be undone.</s-paragraph>
                    {campaigns.length ? (
                        <s-banner tone="warning">
                            <s-paragraph>
                                {campaigns.length} scheduled campaign{campaigns.length === 1 ? '' : 's'} ({names(campaigns)}) will
                                send to all subscribed contacts instead.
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
            ) : null}
        </Modal>
    );
}
