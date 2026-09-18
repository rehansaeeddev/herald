import { Avatar } from '../../components/Avatar';
import { ApiError } from '../../lib/api';
import { toastError } from '../../lib/toast';
import { displayName, useOptIn, useThread } from './api';
import { formatMoney, formatMonthYear } from './format';
import { PANE_HEADER_STYLE, PANE_STYLE, SCROLL_STYLE } from './styles';

export function ContextPanel({ conversationId }: { conversationId: string }) {
    const { data } = useThread(conversationId);
    const optIn = useOptIn();

    const conversation = data?.pages[0]?.conversation;
    const contact = conversation?.contact;
    if (!conversation || !contact) {
        return <div style={PANE_STYLE} />;
    }

    const name = displayName(contact);
    const adminId = contact.shopify_customer_id?.split('/').pop();
    const optInLabel = formatMonthYear(contact.opt_in_at);
    const customerSince = formatMonthYear(contact.created_at) ?? '—';

    function toggleOptIn() {
        optIn.mutate(
            { id: conversation!.id, optIn: !contact!.opt_in },
            { onError: (error) => toastError(error instanceof ApiError ? error.message : 'Could not update consent.') },
        );
    }

    return (
        <div style={PANE_STYLE}>
            <div style={PANE_HEADER_STYLE}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <s-heading>Customer context</s-heading>
                    {adminId ? (
                        <s-button variant="tertiary" icon="external" href={`shopify://admin/customers/${adminId}`} target="_blank">
                            Shopify
                        </s-button>
                    ) : null}
                </div>
            </div>

            <div style={SCROLL_STYLE}>
                <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        <Avatar name={name} />
                        <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600 }}>{name}</div>
                            <div style={{ color: '#6d7175', fontSize: 13 }}>{contact.email || contact.phone || contact.wa_id}</div>
                        </div>
                    </div>

                    <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
                        <Stat label="Total spend" value={formatMoney(contact.total_spend_cents)} />
                        <Stat label="Orders" value={String(contact.orders_count)} />
                        <Stat label="Customer since" value={customerSince} />
                    </div>

                    <s-divider />

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <s-heading>Marketing consent</s-heading>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <s-badge tone={contact.opt_in ? 'success' : 'warning'}>
                                {contact.opt_in ? `Opted in${optInLabel ? ` · ${optInLabel}` : ''}` : 'Not opted in'}
                            </s-badge>
                            <s-button onClick={toggleOptIn} loading={optIn.isPending || undefined}>
                                {contact.opt_in ? 'Withdraw' : 'Mark opted in'}
                            </s-button>
                        </div>
                        <s-text color="subdued">Only send marketing templates to customers who have opted in.</s-text>
                    </div>

                    <s-divider />

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <s-heading>Active order</s-heading>
                        <s-box background="subdued" borderRadius="base" padding="small">
                            <s-text color="subdued">
                                Live order details (items, fulfillment status, shipping address) need the read_orders
                                scope. Add it to sync the customer’s latest order here.
                            </s-text>
                        </s-box>
                    </div>

                    {contact.tags.length ? (
                        <>
                            <s-divider />
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <s-heading>Customer tags</s-heading>
                                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                                    {contact.tags.map((tag) => (
                                        <s-badge key={tag}>{tag}</s-badge>
                                    ))}
                                </div>
                            </div>
                        </>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ color: '#6d7175', fontSize: 12 }}>{label}</span>
            <span style={{ fontWeight: 600 }}>{value}</span>
        </div>
    );
}
