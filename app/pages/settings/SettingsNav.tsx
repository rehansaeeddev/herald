import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { TextInput } from '../../components/TextInput';
import { useShop } from '../../lib/hooks/useShop';
import { CATEGORIES } from './categories';

/**
 * The left settings-nav card, like Shopify's: the shop's name + myshopify domain
 * at the top, a client-side search that filters the category names, then the
 * category list (icon + label, active one highlighted). No staff footer.
 */
export function SettingsNav({ active }: { active: string | null }) {
    const navigate = useNavigate();
    const shop = useShop();
    const [query, setQuery] = useState('');

    const storeName = shop.data?.name || shop.data?.domain?.replace('.myshopify.com', '') || 'Your store';
    const domain = shop.data?.domain ?? '';

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return q ? CATEGORIES.filter((category) => category.label.toLowerCase().includes(q)) : CATEGORIES;
    }, [query]);

    return (
        <div style={{ border: '1px solid var(--p-color-border, #e1e1e1)', borderRadius: 12, overflow: 'hidden', background: 'var(--p-color-bg-surface, #fff)' }}>
            <div style={{ padding: 14, borderBottom: '1px solid var(--p-color-border, #e1e1e1)' }}>
                <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{storeName}</div>
                {domain ? <div style={{ color: '#6d7175', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{domain}</div> : null}
            </div>

            <div style={{ padding: 10, borderBottom: '1px solid var(--p-color-border, #e1e1e1)' }}>
                <TextInput label="Search settings" labelHidden value={query} onChange={setQuery} placeholder="Search" />
            </div>

            <div style={{ padding: 6 }}>
                {shown.length === 0 ? (
                    <div style={{ padding: 12, color: '#6d7175', fontSize: 13 }}>No settings match “{query}”.</div>
                ) : (
                    shown.map((category) => {
                        const isActive = category.key === active;
                        return (
                            <button
                                key={category.key}
                                type="button"
                                onClick={() => navigate(`/settings/${category.key}`)}
                                aria-current={isActive || undefined}
                                style={{
                                    all: 'unset',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    width: '100%',
                                    boxSizing: 'border-box',
                                    padding: '9px 10px',
                                    borderRadius: 8,
                                    cursor: 'pointer',
                                    fontWeight: isActive ? 600 : 400,
                                    background: isActive ? 'var(--p-color-bg-surface-selected, #f1f1f1)' : 'transparent',
                                }}
                            >
                                <s-icon type={category.icon} tone={isActive ? undefined : 'subdued'} />
                                <span>{category.label}</span>
                            </button>
                        );
                    })
                )}
            </div>
        </div>
    );
}
