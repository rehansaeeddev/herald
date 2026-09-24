import { useMemo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router';

import { ApiError } from '../lib/api';
import { toastError, toastSuccess } from '../lib/toast';
import { Select } from '../components/Select';
import { TextInput } from '../components/TextInput';
import { relTime } from './dashboard/format';
import { STATUS_META, STATUS_TABS } from './templates/constants';
import { useConnectionStatus } from '../lib/hooks/useConnectionStatus';
import { useSyncTemplates, useTemplates, type ApiTemplate } from './templates/api';
import { CreateTemplateModal } from './templates/CreateTemplateModal';
import { BulkDeleteModal } from './templates/BulkDeleteModal';
import { MobileCard, MobileCardList } from '../components/MobileCard';
import { useIsMobile } from '../lib/responsive';

type SortValue = 'updated_desc' | 'updated_asc' | 'name_asc' | 'name_desc' | 'used_desc' | 'used_asc';

const SORT_OPTIONS = [
    { value: 'updated_desc', label: 'Updated · Newest' },
    { value: 'updated_asc', label: 'Updated · Oldest' },
    { value: 'name_asc', label: 'Name · A–Z' },
    { value: 'name_desc', label: 'Name · Z–A' },
    { value: 'used_desc', label: 'Used in · Most' },
    { value: 'used_asc', label: 'Used in · Least' },
];

const th: CSSProperties = { padding: '8px 10px', fontWeight: 600, whiteSpace: 'nowrap' };
const td: CSSProperties = { padding: '10px', verticalAlign: 'top' };

function usedCount(template: ApiTemplate): number {
    return template.used_by.automations.length + template.used_by.campaigns.length;
}

/**
 * Templates list (item 22b port). Reads all of the shop's templates once and
 * filters/sorts/searches in the browser — a shop is capped at 250, so that's
 * instant and nothing hits the network per keystroke. The original's fake sample
 * catalog (and its "Showing sample templates" banner) are gone; empty states are
 * honest instead. "Used in" and the delete warning read the real used_by.
 */
export default function Templates() {
    const navigate = useNavigate();
    const { data, isLoading, isError } = useTemplates();
    const connection = useConnectionStatus();
    const sync = useSyncTemplates();
    const isMobile = useIsMobile();

    const [tab, setTab] = useState(0);
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState<SortValue>('updated_desc');
    const [selected, setSelected] = useState<Set<number>>(new Set());
    const [createOpen, setCreateOpen] = useState(false);
    const [bulkOpen, setBulkOpen] = useState(false);

    const templates = data ?? [];
    const connected = connection.data?.connection?.status === 'connected';
    const rejectedCount = templates.filter((template) => template.status === 'rejected').length;

    const counts = useMemo(
        () => STATUS_TABS.map((entry) => (entry.status === null ? templates.length : templates.filter((template) => template.status === entry.status).length)),
        [templates],
    );

    const shown = useMemo(() => {
        const status = STATUS_TABS[tab]?.status ?? null;
        const q = query.trim().toLowerCase();
        const list = templates.filter((template) => {
            if (status && template.status !== status) return false;
            if (q && !template.name.toLowerCase().includes(q) && !template.body.toLowerCase().includes(q)) return false;
            return true;
        });
        return [...list].sort((a, b) => {
            switch (sort) {
                case 'name_asc':
                    return a.name.localeCompare(b.name);
                case 'name_desc':
                    return b.name.localeCompare(a.name);
                case 'used_desc':
                    return usedCount(b) - usedCount(a);
                case 'used_asc':
                    return usedCount(a) - usedCount(b);
                case 'updated_asc':
                    return (a.updated_at ?? '').localeCompare(b.updated_at ?? '');
                default:
                    return (b.updated_at ?? '').localeCompare(a.updated_at ?? '');
            }
        });
    }, [templates, tab, query, sort]);

    const selectedTemplates = templates.filter((template) => selected.has(template.id));
    const allShownSelected = shown.length > 0 && shown.every((template) => selected.has(template.id));

    function toggle(id: number) {
        setSelected((current) => {
            const next = new Set(current);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }

    function toggleAll() {
        setSelected(() => (allShownSelected ? new Set() : new Set(shown.map((template) => template.id))));
    }

    async function runSync() {
        try {
            const result = await sync.mutateAsync();
            toastSuccess(`Synced ${result.synced} template${result.synced === 1 ? '' : 's'} from Meta.`);
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t sync from Meta.');
        }
    }

    return (
        <s-page heading="Templates" inlineSize="large">
            <s-button slot="secondary-actions" onClick={() => setCreateOpen(true)}>
                Create template
            </s-button>
            <s-button slot="secondary-actions" onClick={runSync} loading={sync.isPending || undefined}>
                Sync from Meta
            </s-button>

            <s-stack direction="block" gap="base">
                <s-banner tone="info" heading="Meta approves every template before it can be sent">
                    <s-paragraph>
                        Automations and campaigns can only use approved templates. Most are reviewed within minutes.
                        Replies inside the 24-hour window don’t need a template.
                    </s-paragraph>
                </s-banner>

                {sync.isError ? (
                    <s-banner tone="critical" heading="Couldn’t sync from Meta">
                        <s-paragraph>Check your connection or refresh the access token, then try again.</s-paragraph>
                        <s-button onClick={runSync} loading={sync.isPending || undefined}>
                            Retry
                        </s-button>
                    </s-banner>
                ) : null}

                {rejectedCount > 0 ? (
                    <s-banner tone="critical" heading={`${rejectedCount} template${rejectedCount === 1 ? ' was' : 's were'} rejected`}>
                        <s-paragraph>Open a rejected template to see Meta’s reason, fix it and submit it again.</s-paragraph>
                    </s-banner>
                ) : null}

                <s-section>
                    <s-stack direction="block" gap="base">
                        <s-stack direction="inline" gap="small-300">
                            {STATUS_TABS.map((entry, index) => (
                                <s-button
                                    key={entry.label}
                                    variant={tab === index ? 'primary' : 'tertiary'}
                                    onClick={() => setTab(index)}
                                >
                                    {`${entry.label} ${counts[index]}`}
                                </s-button>
                            ))}
                        </s-stack>

                        <s-stack direction="inline" gap="base" alignItems="end">
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <TextInput label="Search templates" labelHidden value={query} onChange={setQuery} placeholder="Search by name or message" />
                            </div>
                            <Select label="Sort" value={sort} onChange={(value) => setSort(value as SortValue)} options={SORT_OPTIONS} />
                        </s-stack>

                        {selected.size > 0 ? (
                            <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                                <s-text>{`${selected.size} selected`}</s-text>
                                <s-stack direction="inline" gap="small">
                                    <s-button variant="tertiary" onClick={() => setSelected(new Set())}>
                                        Clear
                                    </s-button>
                                    <s-button variant="primary" tone="critical" onClick={() => setBulkOpen(true)}>
                                        Delete
                                    </s-button>
                                </s-stack>
                            </s-stack>
                        ) : null}

                        {isLoading ? (
                            <s-spinner accessibilitylabel="Loading templates" />
                        ) : isError ? (
                            <s-banner tone="critical" heading="Couldn’t load templates">
                                <s-paragraph>Please reload the page.</s-paragraph>
                            </s-banner>
                        ) : shown.length === 0 ? (
                            <EmptyState
                                connected={connected}
                                filtered={Boolean(query.trim()) || tab !== 0}
                                onCreate={() => setCreateOpen(true)}
                            />
                        ) : isMobile ? (
                            <MobileCardList>
                                {shown.map((template) => (
                                    <MobileCard
                                        key={template.id}
                                        onClick={() => navigate(`/templates/${template.id}`)}
                                        leading={
                                            <input
                                                type="checkbox"
                                                checked={selected.has(template.id)}
                                                onChange={() => toggle(template.id)}
                                                aria-label={`Select ${template.name}`}
                                            />
                                        }
                                        title={template.name}
                                        lines={[
                                            <span>
                                                <s-badge tone={STATUS_META[template.status]?.tone}>
                                                    {STATUS_META[template.status]?.label ?? template.status}
                                                </s-badge>{' '}
                                                · <span style={{ textTransform: 'capitalize' }}>{template.category}</span>
                                            </span>,
                                            `${template.language} · Used in ${usedCount(template)}`,
                                        ]}
                                    />
                                ))}
                            </MobileCardList>
                        ) : (
                            <div style={{ overflowX: 'auto' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                                    <thead>
                                        <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--p-color-border, #e1e1e1)' }}>
                                            <th style={{ ...th, width: 36 }}>
                                                <input type="checkbox" checked={allShownSelected} onChange={toggleAll} aria-label="Select all" />
                                            </th>
                                            <th style={th}>Template</th>
                                            <th style={th}>Status</th>
                                            <th style={th}>Category</th>
                                            <th style={th}>Language</th>
                                            <th style={{ ...th, textAlign: 'right' }}>Used in</th>
                                            <th style={th}>Updated</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {shown.map((template) => (
                                            <tr
                                                key={template.id}
                                                onClick={() => navigate(`/templates/${template.id}`)}
                                                style={{ cursor: 'pointer', borderBottom: '1px solid var(--p-color-border, #f1f1f1)' }}
                                            >
                                                <td style={{ ...td, width: 36 }} onClick={(event) => event.stopPropagation()}>
                                                    <input
                                                        type="checkbox"
                                                        checked={selected.has(template.id)}
                                                        onChange={() => toggle(template.id)}
                                                        aria-label={`Select ${template.name}`}
                                                    />
                                                </td>
                                                <td style={td}>
                                                    <div style={{ fontWeight: 600 }}>{template.name}</div>
                                                    <div style={{ color: '#6d7175', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 460 }}>
                                                        {template.status === 'rejected' && template.rejection_reason ? template.rejection_reason : template.body}
                                                    </div>
                                                </td>
                                                <td style={td}>
                                                    <s-badge tone={STATUS_META[template.status]?.tone}>
                                                        {STATUS_META[template.status]?.label ?? template.status}
                                                    </s-badge>
                                                </td>
                                                <td style={{ ...td, textTransform: 'capitalize' }}>{template.category}</td>
                                                <td style={td}>{template.language}</td>
                                                <td style={{ ...td, textAlign: 'right' }}>{usedCount(template) || '—'}</td>
                                                <td style={{ ...td, color: '#6d7175', whiteSpace: 'nowrap' }}>
                                                    {template.updated_at ? relTime(template.updated_at) : '—'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </s-stack>
                </s-section>
            </s-stack>

            <CreateTemplateModal open={createOpen} onClose={() => setCreateOpen(false)} />
            <BulkDeleteModal
                open={bulkOpen}
                templates={selectedTemplates}
                onClose={() => setBulkOpen(false)}
                onDone={() => {
                    setBulkOpen(false);
                    setSelected(new Set());
                }}
            />
        </s-page>
    );
}

function EmptyState({ connected, filtered, onCreate }: { connected: boolean; filtered: boolean; onCreate: () => void }) {
    if (filtered) {
        return (
            <div style={{ padding: 32, textAlign: 'center' }}>
                <s-text color="subdued">No templates match this filter.</s-text>
            </div>
        );
    }
    if (!connected) {
        return (
            <div style={{ padding: 32, textAlign: 'center' }}>
                <s-stack direction="block" gap="small-200" alignItems="center">
                    <s-heading>Connect WhatsApp to sync your templates</s-heading>
                    <s-paragraph color="subdued">
                        Once your WhatsApp Business account is connected, Herald pulls in your approved templates.
                    </s-paragraph>
                    <s-button variant="primary" href="/app/connection">
                        Go to Connection
                    </s-button>
                </s-stack>
            </div>
        );
    }
    return (
        <div style={{ padding: 32, textAlign: 'center' }}>
            <s-stack direction="block" gap="small-200" alignItems="center">
                <s-heading>No templates yet</s-heading>
                <s-paragraph color="subdued">
                    Create your first template to send order confirmations, shipping updates and offers.
                </s-paragraph>
                <s-button variant="primary" onClick={onCreate}>
                    Create template
                </s-button>
            </s-stack>
        </div>
    );
}
