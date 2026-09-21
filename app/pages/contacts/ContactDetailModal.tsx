import { useState, type ReactNode } from 'react';

import { ApiError } from '../../lib/api';
import { exportContact } from '../../lib/endpoints/contacts';
import { toastError, toastSuccess } from '../../lib/toast';
import { formatMoney } from '../../lib/money';
import { Modal } from '../../components/Modal';
import { consentLabel, countryName } from './format';
import type { Contact } from './api';

export function ContactDetailModal({ contact, currency, onClose }: { contact: Contact | null; currency: string | null; onClose: () => void }) {
    const [exporting, setExporting] = useState(false);

    async function exportData() {
        if (!contact) return;
        setExporting(true);
        try {
            const data = await exportContact(contact.id);
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `contact-${contact.id}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            toastSuccess('Exported this contact’s data.');
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t export the data.');
        } finally {
            setExporting(false);
        }
    }

    const source = contact?.opt_in_source ? ` · ${contact.opt_in_source}` : '';

    return (
        <Modal open={contact !== null} onClose={onClose} heading={contact?.name ?? ''} width={520}>
            {contact ? (
                <s-stack direction="block" gap="base">
                    <Row label="Phone">{contact.phone}</Row>
                    <Row label="Country">{countryName(contact.country)}</Row>
                    {contact.email ? <Row label="Email">{contact.email}</Row> : null}
                    <Row label="WhatsApp consent">{consentLabel(contact.consent_status) + source}</Row>
                    <Row label="Orders">{contact.orders_count.toLocaleString()}</Row>
                    <Row label="Total spent">{formatMoney(contact.total_spend_cents, currency)}</Row>
                    {contact.tags.length ? (
                        <Row label="Tags">
                            <s-stack direction="inline" gap="small-300">
                                {contact.tags.map((tag) => (
                                    <s-badge key={tag}>{tag}</s-badge>
                                ))}
                            </s-stack>
                        </Row>
                    ) : null}

                    <s-divider />

                    <s-stack direction="block" gap="small-300">
                        <s-text color="subdued">
                            Download everything Herald holds for this contact — profile, conversations and messages — to
                            fulfil a data request.
                        </s-text>
                        <div>
                            <s-button onClick={exportData} loading={exporting || undefined}>
                                Export data
                            </s-button>
                        </div>
                    </s-stack>
                </s-stack>
            ) : null}
        </Modal>
    );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <s-stack direction="inline" justifyContent="space-between" gap="base" alignItems="center">
            <s-text color="subdued">{label}</s-text>
            <s-text>{children}</s-text>
        </s-stack>
    );
}
