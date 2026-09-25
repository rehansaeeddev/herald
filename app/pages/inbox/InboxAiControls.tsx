import { toastError, toastSuccess } from '../../lib/toast';
import { useSaveAssistant, useSettings } from '../settings/api';
import { useAiStatus } from './api';

/**
 * Quick auto-reply controls in the Inbox header: the Away toggle and the global
 * "Turn AI off now" kill switch. Both just PATCH /settings/assistant. Shown only
 * when AI is configured AND the assistant is in auto-reply mode — in Off /
 * Suggestions there's nothing to gate. Reads the shared settings cache, so
 * changes here reflect on the Settings page too.
 */
export function InboxAiControls() {
    const status = useAiStatus();
    const settings = useSettings();
    const save = useSaveAssistant();

    const assistant = settings.data?.assistant;
    if (!status.data?.enabled || !assistant || assistant.mode !== 'auto') {
        return null;
    }

    function set(fields: { away?: boolean; kill?: boolean }, done: string) {
        save.mutate(fields, {
            onSuccess: () => toastSuccess(done),
            onError: () => toastError('Couldn’t update the assistant. Try again.'),
        });
    }

    const busy = save.isPending || undefined;

    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
            {assistant.kill ? (
                <>
                    <s-badge tone="critical">Auto-reply is off</s-badge>
                    <s-button variant="primary" onClick={() => set({ kill: false }, 'Auto-reply resumed.')} loading={busy}>
                        Resume auto-reply
                    </s-button>
                </>
            ) : (
                <>
                    <s-badge tone={assistant.away ? 'attention' : 'success'}>
                        {assistant.away ? 'Away — assistant is answering' : 'Available — you’re answering'}
                    </s-badge>
                    <s-button variant="tertiary" onClick={() => set({ away: !assistant.away }, assistant.away ? 'Set to available.' : 'Set to away.')} loading={busy}>
                        {assistant.away ? 'Set available' : 'Set away'}
                    </s-button>
                    <s-button variant="tertiary" onClick={() => set({ kill: true }, 'Auto-reply turned off.')} loading={busy}>
                        Turn AI off now
                    </s-button>
                </>
            )}
        </div>
    );
}
