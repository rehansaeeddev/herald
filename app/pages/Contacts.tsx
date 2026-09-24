import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router';

import { useDebouncedValue } from '../lib/useDebouncedValue';
import { formatMoney } from '../lib/money';
import { toastError, toastSuccess } from '../lib/toast';
import { ApiError } from '../lib/api';
import { Select } from '../components/Select';
import { TextInput } from '../components/TextInput';
import { MobileCard, MobileCardList } from '../components/MobileCard';
import { useIsMobile } from '../lib/responsive';
import { useShop } from '../lib/hooks/useShop';
import { relTime } from './dashboard/format';
import {
    useContactStats,
    useContacts,
    useSetConsent,
    type Contact,
    type ConsentStatus,
} from './contacts/api';
import { consentLabel, consentTone, countryName } from './contacts/format';
import { ConsentAttestModal } from './contacts/ConsentAttestModal';
import { ContactDetailModal } from './contacts/ContactDetailModal';
import { ImportContactsModal } from './contacts/ImportContactsModal';
import { clearImportId, readImportId, writeImportId } from './contacts/importStore';

const TABS: Array<{ label: string; consent?: ConsentStatus; key: 'all' | ConsentStatus }> = [
    { label: 'All', key: 'all' },
    { label: 'Subscribed', consent: 'subscribed', key: 'subscribed' },
    { label: 'Unsubscribed', consent: 'unsubscribed', key: 'unsubscribed' },
    { label: 'No consent', consent: 'none', key: 'none' },
];

const SORT_OPTIONS = [
    { value: 'last_message_at:desc', label: 'Last message · Newest' },
    { value: 'last_message_at:asc', label: 'Last message · Oldest' },
    { value: 'total_spend_cents:desc', label: 'Total spent · Highest' },
    { value: 'orders_count:desc', label: 'Orders · Most' },
    { value: 'name:asc', label: 'Name · A–Z' },
];

const th: CSSProperties = { padding: '8px 10px', fontWeight: 600, whiteSpace: 'nowrap' };
const td: CSSProperties = { padding: '10px', verticalAlign: 'top' };

export default function Contacts() {
    const navigate = useNavigate();
    const stats = useContactStats();
    const shop = useShop();
    const currency = shop.data?.currency ?? null;
    const isMobile = useIsMobile();

    const [tab, setTab] = useState(0);
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState('last_message_at:desc');
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const [detail, setDetail] = useState<Contact | null>(null);
    const [attestOpen, setAttestOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [importId, setImportId] = useState<number | null>(() => readImportId());

    const trimmed = query.trim();
    const debounced = useDebouncedValue(trimmed, 300);
    const search = debounced.length >= 3 ? debounced : undefined;
    const shortHint = trimmed.length > 0 && trimmed.length < 3;

    const [sortKey, sortDir] = sort.split(':');
    const consent = TABS[tab].consent;

    const list = useContacts({ consent, search, sort: sortKey, dir: sortDir });
    const contacts = list.data?.pages.flatMap((page) => page.data) ?? [];

    const setConsent = useSetConsent();

    // A tab/filter change makes the old selection meaningless.
    useEffect(() => {
        setSelected(new Set());
    }, [tab, search]);

    const counts = useMemo(() => {
        const s = stats.data;
        return {
            all: s?.all ?? 0,
            subscribed: s?.subscribed ?? 0,
            unsubscribed: s?.unsubscribed ?? 0,
            none: s?.none ?? 0,
        };
    }, [stats.data]);

    function toggle(id: number) {
        setSelected((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }
    const allShownSelected = contacts.length > 0 && contacts.every((c) => selected.has(c.id));
    function toggleAll() {
        setSelected(() => (allShownSelected ? new Set() : new Set(contacts.map((c) => c.id))));
    }

    async function markConsent(status: ConsentStatus, confirm?: boolean) {
        const ids = [...selected];
        try {
            await setConsent.mutateAsync({ ids, consent: status, confirm_consent: confirm });
            toastSuccess(`Updated ${ids.length} contact${ids.length === 1 ? '' : 's'} → ${consentLabel(status).toLowerCase()}.`);
            setSelected(new Set());
            setAttestOpen(false);
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t update consent.');
        }
    }

    function startImport(id: number) {
        writeImportId(id);
        setImportId(id);
    }
    function dismissImport() {
        clearImportId();
        setImportId(null);
        setImportOpen(false);
    }

    const total = counts[TABS[tab].key === 'all' ? 'all' : (TABS[tab].key as 'subscribed' | 'unsubscribed' | 'none')];

    return (
        <s-page heading="Contacts" inlineSize="large">
            <s-button slot="secondary-actions" onClick={() => setImportOpen(true)}>
                Import contacts
            </s-button>

            <s-paragraph color="subdued">Customers with a phone number and their WhatsApp marketing consent.</s-paragraph>

            <s-stack direction="block" gap="base">
                {importId !== null ? (
                    <s-banner tone="info">
                        <s-paragraph>A contact import is in progress or finished.</s-paragraph>
                        <s-button onClick={() => setImportOpen(true)}>View import</s-button>
                    </s-banner>
                ) : null}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
                    <MetricCard label="All contacts" value={counts.all} sub="Customers with a phone number" />
                    <MetricCard label="Subscribed" value={counts.subscribed} sub={`${stats.data?.opt_in_rate ?? 0}% opt-in rate`} />
                    <MetricCard label="Unsubscribed" value={counts.unsubscribed} sub="Never receive marketing" />
                    <MetricCard label="No consent yet" value={counts.none} sub="Order updates only" />
                </div>

                <s-section>
                    <s-stack direction="block" gap="base">
                        <s-stack direction="inline" gap="small-300">
                            {TABS.map((entry, index) => (
                                <s-button
                                    key={entry.label}
                                    variant={tab === index ? 'primary' : 'tertiary'}
                                    onClick={() => setTab(index)}
                                >
                                    {`${entry.label} ${counts[entry.key === 'all' ? 'all' : (entry.key as 'subscribed' | 'unsubscribed' | 'none')].toLocaleString()}`}
                                </s-button>
                            ))}
                        </s-stack>

                        <s-stack direction="inline" gap="base" alignItems="end">
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <TextInput label="Search contacts" labelHidden value={query} onChange={setQuery} placeholder="Search by name or phone" />
                                {shortHint ? <s-text color="subdued">Type at least 3 characters</s-text> : null}
                            </div>
                            <Select label="Sort" value={sort} onChange={setSort} options={SORT_OPTIONS} />
                        </s-stack>

                        {selected.size > 0 ? (
                            <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                                <s-text>{`${selected.size} selected`}</s-text>
                                <s-stack direction="inline" gap="small">
                                    <s-button variant="tertiary" onClick={() => setSelected(new Set())}>Clear</s-button>
                                    <s-button onClick={() => setAttestOpen(true)}>Mark subscribed</s-button>
                                    <s-button onClick={() => markConsent('unsubscribed')} loading={setConsent.isPending || undefined}>Unsubscribe</s-button>
                                    <s-button variant="primary" onClick={() => navigate('/campaigns')}>Send broadcast</s-button>
                                </s-stack>
                            </s-stack>
                        ) : (
                            <s-text color="subdued">{total.toLocaleString()} contact{total === 1 ? '' : 's'}</s-text>
                        )}

                        {list.isLoading ? (
                            <s-spinner accessibilitylabel="Loading contacts" />
                        ) : list.isError ? (
                            <s-banner tone="critical" heading="Couldn’t load contacts"><s-paragraph>Please reload the page.</s-paragraph></s-banner>
                        ) : contacts.length === 0 ? (
                            <div style={{ padding: 32, textAlign: 'center' }}>
                                <s-stack direction="block" gap="small-200" alignItems="center">
                                    <s-heading>No contacts here yet</s-heading>
                                    <s-paragraph color="subdued">
                                        Contacts appear as customers message your WhatsApp number or opt in at checkout. Try another tab or clear your search.
                                    </s-paragraph>
                                </s-stack>
                            </div>
                        ) : isMobile ? (
                            <MobileCardList>
                                {contacts.map((contact) => (
                                    <MobileCard
                                        key={contact.id}
                                        onClick={() => setDetail(contact)}
                                        leading={
                                            <input
                                                type="checkbox"
                                                checked={selected.has(contact.id)}
                                                onChange={() => toggle(contact.id)}
                                                aria-label={`Select ${contact.name}`}
                                            />
                                        }
                                        title={
                                            <>
                                                {contact.name}
                                                {contact.tags.map((tag) => (
                                                    <span key={tag} style={{ marginLeft: 6 }}>
                                                        <s-badge>{tag}</s-badge>
                                                    </span>
                                                ))}
                                            </>
                                        }
                                        lines={[
                                            <span>
                                                {contact.phone} · <s-badge tone={consentTone(contact.consent_status)}>{consentLabel(contact.consent_status)}</s-badge>
                                            </span>,
                                            <span>
                                                {contact.orders_count.toLocaleString()} orders · {formatMoney(contact.total_spend_cents, currency)}
                                            </span>,
                                        ]}
                                    />
                                ))}
                                {list.hasNextPage ? (
                                    <div style={{ display: 'grid' }}>
                                        <s-button
                                            variant="tertiary"
                                            onClick={() => list.fetchNextPage()}
                                            loading={list.isFetchingNextPage || undefined}
                                        >
                                            Load more
                                        </s-button>
                                    </div>
                                ) : null}
                            </MobileCardList>
                        ) : (
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                                    <thead>
                                        <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--p-color-border, #e1e1e1)' }}>
                                            <th style={{ ...th, width: 36 }}>
                                                <input type="checkbox" checked={allShownSelected} onChange={toggleAll} aria-label="Select all" />
                                            </th>
                                            <th style={th}>Contact</th>
                                            <th style={th}>WhatsApp consent</th>
                                            <th style={th}>Country</th>
                                            <th style={{ ...th, textAlign: 'right' }}>Orders</th>
                                            <th style={{ ...th, textAlign: 'right' }}>Total spent</th>
                                            <th style={th}>Last message</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {contacts.map((contact) => (
                                            <tr
                                                key={contact.id}
                                                onClick={() => setDetail(contact)}
                                                style={{ cursor: 'pointer', borderBottom: '1px solid var(--p-color-border, #f1f1f1)' }}
                                            >
                                                <td style={{ ...td, width: 36 }} onClick={(event) => event.stopPropagation()}>
                                                    <input type="checkbox" checked={selected.has(contact.id)} onChange={() => toggle(contact.id)} aria-label={`Select ${contact.name}`} />
                                                </td>
                                                <td style={td}>
                                                    <div style={{ fontWeight: 600 }}>
                                                        {contact.name}
                                                        {contact.tags.map((tag) => (
                                                            <span key={tag} style={{ marginLeft: 6 }}>
                                                                <s-badge>{tag}</s-badge>
                                                            </span>
                                                        ))}
                                                    </div>
                                                    <div style={{ color: '#6d7175' }}>{contact.phone}</div>
                                                </td>
                                                <td style={td}>
                                                    <s-badge tone={consentTone(contact.consent_status)}>{consentLabel(contact.consent_status)}</s-badge>
                                                </td>
                                                <td style={td}>{countryName(contact.country)}</td>
                                                <td style={{ ...td, textAlign: 'right' }}>{contact.orders_count.toLocaleString()}</td>
                                                <td style={{ ...td, textAlign: 'right' }}>{formatMoney(contact.total_spend_cents, currency)}</td>
                                                <td style={{ ...td, color: '#6d7175', whiteSpace: 'nowrap' }}>
                                                    {contact.last_message_at ? relTime(contact.last_message_at) : '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                {list.hasNextPage ? (
                                    <div style={{ marginTop: 12 }}>
                                        <s-button variant="tertiary" onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage || undefined}>
                                            Load more
                                        </s-button>
                                    </div>
                                ) : null}
                            </div>
                        )}
                    </s-stack>
                </s-section>
            </s-stack>

            <ConsentAttestModal
                open={attestOpen}
                count={selected.size}
                pending={setConsent.isPending}
                onConfirm={() => markConsent('subscribed', true)}
                onClose={() => setAttestOpen(false)}
            />
            <ContactDetailModal contact={detail} currency={currency} onClose={() => setDetail(null)} />
            <ImportContactsModal
                open={importOpen}
                importId={importId}
                onStarted={startImport}
                onDismiss={dismissImport}
                onClose={() => setImportOpen(false)}
            />
        </s-page>
    );
}

function MetricCard({ label, value, sub }: { label: string; value: number; sub: string }) {
    return (
        <s-box border="base" borderRadius="base" padding="base">
            <s-stack direction="block" gap="small-300">
                <s-text color="subdued">{label}</s-text>
                <s-heading>{value.toLocaleString()}</s-heading>
                <s-text color="subdued">{sub}</s-text>
            </s-stack>
        </s-box>
    );
}
