import { ApiError } from '../lib/api';
import { currencyDecimals, formatMoney } from '../lib/money';
import { toastError } from '../lib/toast';
import { useBilling, useSubscribe, type BillingPlan, type BillingState } from './billing/api';

type Tone = 'success' | 'warning' | 'critical' | undefined;

function statusBadge(status: string | null): { label: string; tone: Tone } | null {
    if (!status) return null;
    switch (status) {
        case 'active':
            return { label: 'Active', tone: 'success' };
        case 'pending':
            return { label: 'Pending approval', tone: 'warning' };
        case 'frozen':
            return { label: 'Frozen', tone: 'warning' };
        default:
            return { label: status.charAt(0).toUpperCase() + status.slice(1), tone: 'critical' };
    }
}

function planPrice(plan: BillingPlan): string {
    const cents = Math.round(plan.amount * 10 ** currencyDecimals(plan.currency));
    return formatMoney(cents, plan.currency);
}

function intervalLabel(interval: string): string {
    if (interval === 'EVERY_30_DAYS') return 'per month';
    if (interval === 'ANNUAL') return 'per year';
    return interval;
}

/**
 * Billing (item 49 port) — Shopify Billing API. Plans come from the server's
 * config; while none are set the page says so honestly rather than showing a fake
 * price list (which is all the original ever had).
 */
export default function Billing() {
    const { data, isLoading, isError } = useBilling();
    const subscribe = useSubscribe();

    async function choose(plan: string) {
        try {
            const { confirmation_url } = await subscribe.mutateAsync(plan);
            // Leave the embedded app for Shopify's approval screen (App Bridge
            // navigates the top frame on "_top").
            window.open(confirmation_url, '_top');
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t start that subscription.');
        }
    }

    return (
        <s-page heading="Billing" inlineSize="large">
            <s-paragraph color="subdued">
                Charged through Shopify — you approve every charge in your Shopify admin.
            </s-paragraph>

            {isLoading ? (
                <s-spinner accessibilitylabel="Loading billing" />
            ) : isError || !data ? (
                <s-banner tone="critical" heading="Couldn’t load billing">
                    <s-paragraph>Please reload the page.</s-paragraph>
                </s-banner>
            ) : (
                <Billed data={data} onChoose={choose} choosing={subscribe.isPending} />
            )}
        </s-page>
    );
}

function Billed({ data, onChoose, choosing }: { data: BillingState; onChoose: (plan: string) => void; choosing: boolean }) {
    const badge = statusBadge(data.current.status);
    return (
        <s-stack direction="block" gap="large">
            {data.test ? (
                <s-banner tone="info">
                    <s-paragraph>Test mode — subscriptions won’t charge a real card.</s-paragraph>
                </s-banner>
            ) : null}

            <s-section heading="Your plan">
                <s-stack direction="block" gap="small">
                    <s-stack direction="inline" gap="small-200" alignItems="center">
                        <s-text fontWeight="bold">{data.current.plan ?? 'No active plan'}</s-text>
                        {badge ? <s-badge tone={badge.tone}>{badge.label}</s-badge> : null}
                    </s-stack>
                    <s-text color="subdued">{`${data.usage.conversations_this_month.toLocaleString()} conversations this month`}</s-text>
                </s-stack>
            </s-section>

            {data.plans.length === 0 ? (
                <s-section>
                    <div style={{ padding: 32, textAlign: 'center' }}>
                        <s-stack direction="block" gap="small-200" alignItems="center">
                            <s-heading>Plans aren’t available yet</s-heading>
                            <s-paragraph color="subdued">
                                Pricing is being finalised. You’ll be able to choose a plan here soon — nothing is charged in the meantime.
                            </s-paragraph>
                        </s-stack>
                    </div>
                </s-section>
            ) : (
                <s-section heading="Choose a plan">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                        {data.plans.map((plan) => (
                            <PlanCard
                                key={plan.key}
                                plan={plan}
                                current={data.current.plan === plan.key && data.current.status === 'active'}
                                onChoose={() => onChoose(plan.key)}
                                choosing={choosing}
                            />
                        ))}
                    </div>
                </s-section>
            )}
        </s-stack>
    );
}

function PlanCard({ plan, current, onChoose, choosing }: { plan: BillingPlan; current: boolean; onChoose: () => void; choosing: boolean }) {
    return (
        <div
            style={{
                flex: '1 1 220px',
                minWidth: 200,
                border: `${current ? 2 : 1}px solid var(--p-color-border${current ? '-emphasis' : ''}, ${current ? '#008060' : '#e1e1e1'})`,
                borderRadius: 12,
                padding: 16,
            }}
        >
            <s-stack direction="block" gap="small-200">
                <s-stack direction="inline" gap="small-200" alignItems="center">
                    <s-text fontWeight="bold">{plan.name}</s-text>
                    {current ? <s-badge tone="success">Current</s-badge> : null}
                </s-stack>
                <div>
                    <span style={{ fontSize: 24, fontWeight: 700 }}>{planPrice(plan)}</span>{' '}
                    <s-text color="subdued">{intervalLabel(plan.interval)}</s-text>
                </div>
                {plan.conversation_limit != null ? (
                    <s-text color="subdued">{`${plan.conversation_limit.toLocaleString()} conversations / month`}</s-text>
                ) : (
                    <s-text color="subdued">Unmetered conversations</s-text>
                )}
                {plan.trial_days > 0 ? <s-text color="subdued">{`${plan.trial_days}-day free trial`}</s-text> : null}
                <div>
                    <s-button variant={current ? 'tertiary' : 'primary'} disabled={current || choosing || undefined} onClick={onChoose}>
                        {current ? 'Current plan' : 'Choose'}
                    </s-button>
                </div>
            </s-stack>
        </div>
    );
}
