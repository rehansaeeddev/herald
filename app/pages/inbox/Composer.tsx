import { useRef, type KeyboardEvent } from 'react';

import { toastError, toastSuccess } from '../../lib/toast';
import { useSuggestReply } from './api';
import { windowLabel } from './format';

/**
 * The reply composer. Free-form text is gated on the SERVER window_open flag —
 * when the window is closed the textarea and Send are disabled (so a merchant
 * can't type a reply WhatsApp would refuse), but the Templates button stays live
 * as the re-engagement path. Enter sends, Shift+Enter is a newline.
 */
export function Composer({
    conversationId,
    aiEnabled,
    windowOpen,
    windowExpiresAt,
    sending,
    onSendText,
    onSendMedia,
    templateModalId,
}: {
    conversationId: string;
    aiEnabled: boolean;
    windowOpen: boolean;
    windowExpiresAt: string | null;
    sending: boolean;
    onSendText: (body: string) => void;
    onSendMedia: (file: File) => void;
    templateModalId: string;
}) {
    const textRef = useRef<HTMLTextAreaElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const suggestion = useSuggestReply();

    // Ask the AI for a draft and drop it into the textarea for the agent to
    // review/edit/send. Nothing is sent automatically (human-in-loop).
    function suggest() {
        suggestion.mutate(conversationId, {
            onSuccess: (result) => {
                const el = textRef.current;
                if (result.reply.trim() !== '') {
                    if (el) {
                        el.value = result.reply;
                        el.focus();
                    }
                    toastSuccess(
                        result.handoff
                            ? "Draft added — the AI wasn't fully confident, so review it before sending."
                            : 'Draft added — review before sending.',
                    );
                } else {
                    toastError("The AI couldn't draft a reply here — please answer manually.");
                }
            },
            onError: () => toastError('Could not get a suggestion. Please try again.'),
        });
    }

    function onPickFile(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (file) onSendMedia(file);
        event.target.value = ''; // allow re-picking the same file
    }

    // Inside the window: show the useful time-left hint. Outside it, the Thread's
    // banner already explains the state — don't repeat the same warning here.
    const hint = windowOpen
        ? `${windowLabel(windowExpiresAt) ?? 'Some time'} left in the customer-service window · free-form replies allowed.`
        : null;

    function submit() {
        const el = textRef.current;
        if (!el) return;
        const body = el.value.trim();
        if (!body) {
            toastError('Type a reply first.');
            return;
        }
        onSendText(body);
        el.value = '';
    }

    function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            submit();
        }
    }

    return (
        <div style={{ borderTop: '1px solid var(--p-color-border, #e1e1e1)' }}>
            <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {hint ? <s-text color="subdued">{hint}</s-text> : null}

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {aiEnabled ? (
                        <s-button
                            variant="tertiary"
                            onClick={suggest}
                            disabled={!windowOpen || suggestion.isPending || undefined}
                            loading={suggestion.isPending || undefined}
                        >
                            ✨ Suggest reply
                        </s-button>
                    ) : null}
                    <s-button variant="tertiary" command="show" commandFor={templateModalId}>
                        Templates
                    </s-button>
                    <s-button variant="tertiary" onClick={() => fileRef.current?.click()} disabled={!windowOpen || undefined}>
                        Attach
                    </s-button>
                    <s-button variant="tertiary" disabled aria-label="Emoji — coming soon">
                        😊
                    </s-button>
                    <input
                        ref={fileRef}
                        type="file"
                        accept="image/*,application/pdf"
                        style={{ display: 'none' }}
                        onChange={onPickFile}
                    />
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                    <textarea
                        ref={textRef}
                        rows={3}
                        disabled={!windowOpen}
                        onKeyDown={onKeyDown}
                        placeholder="Type a reply…  (Enter to send, Shift+Enter for a new line)"
                        style={{
                            flex: 1,
                            resize: 'vertical',
                            padding: 12,
                            borderRadius: 8,
                            border: '1px solid var(--p-color-border, #e1e1e1)',
                            fontFamily: 'inherit',
                            fontSize: 14,
                            lineHeight: 1.5,
                            minHeight: 88,
                            background: windowOpen ? '#fff' : '#f6f6f7',
                        }}
                    />
                    <s-button variant="primary" onClick={submit} disabled={!windowOpen} loading={sending || undefined}>
                        Send
                    </s-button>
                </div>
            </div>
        </div>
    );
}
