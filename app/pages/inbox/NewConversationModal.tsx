import { useState } from 'react';

import { api, ApiError, newIdempotencyKey } from '../../lib/api';
import { toastError } from '../../lib/toast';
import { useDebouncedValue } from '../../lib/useDebouncedValue';
import { TextInput } from '../../components/TextInput';
import { useCustomerSearch, type CustomerHit } from './api';

interface StartInput {
    wa_id: string;
    name?: string;
    shopify_customer_id?: string;
}

/**
 * Start a new thread: search a Shopify customer (>= 3 chars) or enter a number
 * manually. On start we create the conversation and send the opening template,
 * then open the thread. A plain controlled overlay — an s-page-slotted button's
 * `command` can't reliably drive an s-modal.
 */
export function NewConversationModal({
    open,
    onClose,
    onStarted,
}: {
    open: boolean;
    onClose: () => void;
    onStarted: (id: string) => void;
}) {
    const [query, setQuery] = useState('');
    const [manualName, setManualName] = useState('');
    const [manualPhone, setManualPhone] = useState('');
    const [starting, setStarting] = useState(false);

    const trimmed = query.trim();
    const debounced = useDebouncedValue(trimmed, 300);
    const search = debounced.length >= 3 ? debounced : '';
    const { data, isFetching } = useCustomerSearch(search);
    const customers = data?.customers ?? [];

    if (!open) return null;

    async function start(input: StartInput) {
        setStarting(true);
        try {
            const { conversation } = await api.post<{ conversation: { id: string } }>('/conversations', input);
            try {
                await api.post(`/conversations/${conversation.id}/messages`, {
                    type: 'template',
                    template: 'hello_world',
                    language: 'en_US',
                    client_message_id: newIdempotencyKey(),
                });
            } catch {
                // ignore — a failed opener still lands in a visible thread
            }
            onStarted(conversation.id);
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : "Couldn't start the conversation.");
        } finally {
            setStarting(false);
        }
    }

    function startManual() {
        if (manualPhone.replace(/[^\d]/g, '').length < 8) {
            toastError('Enter a valid phone number with country code.');
            return;
        }
        start({ wa_id: manualPhone, name: manualName || undefined });
    }

    return (
        <div
            role="presentation"
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.4)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1000,
                padding: 16,
            }}
        >
            <div
                role="dialog"
                aria-label="New conversation"
                onClick={(event) => event.stopPropagation()}
                style={{ background: '#fff', borderRadius: 12, width: 520, maxWidth: '100%', maxHeight: '85vh', overflow: 'auto', padding: 20 }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <s-heading>New conversation</s-heading>
                    <button type="button" onClick={onClose} aria-label="Close" style={{ all: 'unset', cursor: 'pointer', fontSize: 18, color: '#6d7175' }}>
                        ✕
                    </button>
                </div>

                <s-stack direction="block" gap="base">
                    <s-paragraph color="subdued">
                        Search a Shopify customer with a phone number. Herald sends an opening template to start the
                        thread (only customers you have consent to message).
                    </s-paragraph>

                    <TextInput
                        label="Search customers"
                        labelHidden
                        value={query}
                        onChange={setQuery}
                        placeholder="Search by name, email or phone"
                    />

                    {trimmed.length > 0 && trimmed.length < 3 ? <s-text color="subdued">Type at least 3 characters</s-text> : null}

                    {search ? (
                        isFetching ? (
                            <s-spinner accessibilitylabel="Searching" />
                        ) : customers.length === 0 ? (
                            <s-text color="subdued">No customers with a phone number match “{search}”.</s-text>
                        ) : (
                            <s-stack direction="block" gap="small-300">
                                {customers.map((customer) => (
                                    <CustomerRow
                                        key={customer.id}
                                        customer={customer}
                                        disabled={starting}
                                        onStart={() =>
                                            start({ wa_id: customer.phone, name: customer.name, shopify_customer_id: customer.id })
                                        }
                                    />
                                ))}
                            </s-stack>
                        )
                    ) : null}

                    <s-divider />

                    <s-heading>Or enter a number manually</s-heading>
                    <s-text color="subdued">Only message people who have agreed to hear from you on WhatsApp.</s-text>
                    <TextInput label="Name (optional)" value={manualName} onChange={setManualName} placeholder="e.g. Ali Ahmed" />
                    <TextInput
                        label="WhatsApp number"
                        value={manualPhone}
                        onChange={setManualPhone}
                        type="tel"
                        placeholder="e.g. 923001234567 (country code, no +)"
                    />
                    <div>
                        <s-button variant="primary" onClick={startManual} loading={starting || undefined}>
                            Start chat
                        </s-button>
                    </div>
                </s-stack>
            </div>
        </div>
    );
}

function CustomerRow({ customer, disabled, onStart }: { customer: CustomerHit; disabled: boolean; onStart: () => void }) {
    return (
        <div
            style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                padding: 10,
                border: '1px solid var(--p-color-border, #e1e1e1)',
                borderRadius: 8,
            }}
        >
            <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{customer.name}</div>
                <div style={{ color: '#6d7175', fontSize: 13 }}>
                    {customer.phone}
                    {customer.orders_count ? ` · ${customer.orders_count} orders` : ''}
                </div>
            </div>
            <s-button onClick={onStart} disabled={disabled || undefined}>
                Start chat
            </s-button>
        </div>
    );
}
