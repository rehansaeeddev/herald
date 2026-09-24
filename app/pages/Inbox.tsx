import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { ConversationList } from './inbox/ConversationList';
import { ContextPanel } from './inbox/ContextPanel';
import { NewConversationModal } from './inbox/NewConversationModal';
import { Thread } from './inbox/Thread';

const NARROW = 768;

/**
 * Inbox — the three-pane WhatsApp shell (conversation list | thread | customer
 * context). The active conversation is the `?c=` query param, like the original.
 * At narrow widths it collapses to one pane (list, or the open thread with a
 * back link) so it never overflows and never jumps straight into a thread.
 */
export default function Inbox() {
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();
    const activeId = searchParams.get('c');
    const [newOpen, setNewOpen] = useState(false);
    const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < NARROW);

    useEffect(() => {
        const onResize = () => setNarrow(window.innerWidth < NARROW);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    function setActive(id: string | null) {
        setSearchParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                if (id === null) next.delete('c');
                else next.set('c', id);
                return next;
            },
            { replace: true },
        );
    }

    const list = (
        <ConversationList activeId={activeId} onSelect={setActive} onNewConversation={() => setNewOpen(true)} />
    );

    return (
        <s-page heading="Inbox" inlineSize="large">
            <s-button slot="secondary-actions" onClick={() => setNewOpen(true)}>
                New conversation
            </s-button>
            <s-button slot="secondary-actions" onClick={() => navigate('/campaigns')}>
                Broadcast message
            </s-button>

            <s-paragraph color="subdued">
                WhatsApp conversations with your customers. Free-form replies allowed inside the 24-hour service window.
            </s-paragraph>

            <div style={{ display: 'flex', gap: 16, height: 'calc(100dvh - 210px)', minHeight: 480 }}>
                {narrow ? (
                    activeId ? (
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <s-button variant="tertiary" onClick={() => setActive(null)}>
                                ← Conversations
                            </s-button>
                            <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
                                <Thread conversationId={activeId} />
                            </div>
                        </div>
                    ) : (
                        <div style={{ flex: 1, minWidth: 0, display: 'flex' }}>{list}</div>
                    )
                ) : (
                    <>
                        <div style={{ flex: '0 0 340px', maxWidth: 340, minWidth: 0, display: 'flex' }}>{list}</div>
                        <div style={{ flex: 1, minWidth: 0, display: 'flex' }}>
                            <Thread conversationId={activeId} />
                        </div>
                        {activeId ? (
                            <div style={{ flex: '0 0 320px', maxWidth: 320, minWidth: 0, display: 'flex' }}>
                                <ContextPanel conversationId={activeId} />
                            </div>
                        ) : null}
                    </>
                )}
            </div>

            <NewConversationModal
                open={newOpen}
                onClose={() => setNewOpen(false)}
                onStarted={(id) => {
                    setNewOpen(false);
                    setActive(id);
                }}
            />
        </s-page>
    );
}
