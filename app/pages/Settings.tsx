import { Navigate, useNavigate, useParams } from 'react-router';

import { useMediaQuery } from '../lib/hooks/useMediaQuery';
import { useSettings } from './settings/api';
import { categoryMeta, DEFAULT_CATEGORY } from './settings/categories';
import { CategoryContent } from './settings/SettingsCategory';
import { SettingsNav } from './settings/SettingsNav';

const cardBorder = '1px solid var(--p-color-border, #e1e1e1)';

/**
 * Settings (item 51) — a Shopify-admin-style hub: a left category nav and right
 * content, one route per category. `/settings` lands on General (desktop) or shows
 * the nav as a full list (mobile); a category opens its page (mobile gets a Back).
 * The App Bridge nav keeps a single "Settings" item — the categories live here.
 */
export default function Settings() {
    const { category } = useParams();
    const navigate = useNavigate();
    const isMobile = useMediaQuery('(max-width: 768px)');
    const { data, isLoading, isError } = useSettings();

    const meta = categoryMeta(category);

    // Desktop opens straight into a category; an unknown one falls back to General.
    if (!isMobile && !category) return <Navigate to={`/settings/${DEFAULT_CATEGORY}`} replace />;
    if (category && !meta) return <Navigate to={`/settings/${DEFAULT_CATEGORY}`} replace />;

    // Mobile with no category: the nav as a full-width list (Shopify's mobile flow).
    if (isMobile && !category) {
        return (
            <s-page heading="Settings">
                <SettingsNav active={null} />
            </s-page>
        );
    }

    return (
        <s-page heading="Settings" inlineSize="large">
            {isMobile ? (
                <s-button slot="secondary-actions" onClick={() => navigate('/settings')}>
                    All settings
                </s-button>
            ) : null}

            <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                {!isMobile ? (
                    <div style={{ flex: '0 0 240px', minWidth: 210, maxWidth: 260 }}>
                        <SettingsNav active={category ?? null} />
                    </div>
                ) : null}

                <div style={{ flex: '1 1 380px', minWidth: 0 }}>
                    {/* Category title with its icon. */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14, paddingBottom: 8, borderBottom: cardBorder }}>
                        {meta ? <s-icon type={meta.icon} /> : null}
                        <s-heading>{meta?.label ?? 'Settings'}</s-heading>
                    </div>

                    {isLoading ? (
                        <s-spinner accessibilitylabel="Loading settings" />
                    ) : isError || !data ? (
                        <s-banner tone="critical" heading="Couldn’t load settings">
                            <s-paragraph>Please reload the page.</s-paragraph>
                        </s-banner>
                    ) : (
                        <CategoryContent category={category as string} data={data} />
                    )}
                </div>
            </div>
        </s-page>
    );
}
