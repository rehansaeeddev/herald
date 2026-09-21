import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';

import { ApiError } from '../lib/api';
import { toastError, toastSuccess } from '../lib/toast';
import { setupComplete, useDismissSetup, useSetupStatus } from '../lib/hooks/useSetupStatus';
import { TestMessageModal } from './dashboard/TestMessageModal';

/**
 * Setup wizard (item 37 port) — three steps to go live, each driven by a REAL
 * signal from GET /setup/status (the original faked two of the three checkmarks
 * in client state and forgot them on reload). Every step links to where the real
 * action lives — connect on the Connection page, automations on the Automations
 * page, and the test send right here (the same endpoint the Dashboard uses). The
 * fake "enable these automations" choice-list is gone: turning automations on is
 * a real page, not a toggle that persisted nothing. "Skip for now" is remembered.
 */
export default function Wizard() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const status = useSetupStatus();
    const dismiss = useDismissSetup();
    const [testOpen, setTestOpen] = useState(false);

    const s = status.data;
    const connected = s?.connected ?? false;
    const activeCount = s?.automations_active ?? 0;
    const testSent = s?.test_sent ?? false;
    const allDone = setupComplete(s);

    const steps = [
        {
            title: 'Connect WhatsApp Business',
            done: connected,
            detail: connected
                ? 'Connected — you’re ready for the next step.'
                : 'One click — Meta handles the number and the verification for you.',
            action: { label: connected ? 'Manage' : 'Connect', href: '/app/connection' as const },
        },
        {
            title: 'Turn on your first automation',
            done: activeCount > 0,
            detail:
                activeCount > 0
                    ? `${activeCount} automation${activeCount === 1 ? '' : 's'} live.`
                    : 'Order confirmations, shipping updates and cart recovery — set them up on the Automations page.',
            action: { label: activeCount > 0 ? 'View automations' : 'Set up automations', href: '/app/automations' as const },
        },
        {
            title: 'Send yourself a test',
            done: testSent,
            detail: testSent
                ? 'Test delivered — Meta → Herald → your phone works end to end.'
                : 'Confirm the whole pipeline with one send of the approved hello_world template.',
            action: { label: testSent ? 'Send again' : 'Send a test', onClick: () => setTestOpen(true), disabled: !connected },
        },
    ];

    const doneCount = steps.filter((step) => step.done).length;

    async function skip() {
        try {
            await dismiss.mutateAsync();
            toastSuccess('Skipped — you can finish setup anytime from the Dashboard.');
            navigate('/');
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t save that.');
        }
    }

    return (
        <s-page heading="Set up Herald" inlineSize="large">
            <s-button slot="secondary-actions" onClick={() => navigate('/')}>
                Back to dashboard
            </s-button>
            {!allDone ? (
                <s-button slot="secondary-actions" onClick={skip} loading={dismiss.isPending || undefined}>
                    Skip for now
                </s-button>
            ) : null}

            <s-paragraph color="subdued">Finish these three steps to go live — about two minutes.</s-paragraph>

            {status.isLoading ? (
                <s-spinner accessibilitylabel="Loading setup status" />
            ) : status.isError ? (
                <s-banner tone="critical" heading="Couldn’t load your setup status">
                    <s-paragraph>Please reload the page.</s-paragraph>
                </s-banner>
            ) : (
                <s-section>
                    <s-stack direction="block" gap="base">
                        <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                            <s-heading>Setup guide</s-heading>
                            <s-text color="subdued">{`${doneCount} of ${steps.length} complete`}</s-text>
                        </s-stack>
                        <ProgressBar value={doneCount} total={steps.length} />

                        <s-stack direction="block" gap="small">
                            {steps.map((step) => (
                                <StepRow key={step.title} {...step} />
                            ))}
                        </s-stack>
                    </s-stack>
                </s-section>
            )}

            {allDone ? (
                <s-section>
                    <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                        <s-stack direction="inline" alignItems="center" gap="small-200">
                            <s-icon type="check-circle" tone="success" />
                            <s-stack direction="block" gap="small-500">
                                <s-heading>You’re all set</s-heading>
                                <s-text color="subdued">Herald is live. Head to the Dashboard to watch activity roll in.</s-text>
                            </s-stack>
                        </s-stack>
                        <s-button variant="primary" onClick={() => navigate('/')}>
                            Go to dashboard
                        </s-button>
                    </s-stack>
                </s-section>
            ) : null}

            <TestMessageModal
                open={testOpen}
                connected={connected}
                onClose={() => {
                    setTestOpen(false);
                    // A successful send wrote the connection_test_send event — refetch
                    // so step 3 flips to done.
                    queryClient.invalidateQueries({ queryKey: ['setup'] });
                }}
            />
        </s-page>
    );
}

function ProgressBar({ value, total }: { value: number; total: number }) {
    const pct = total > 0 ? Math.round((value / total) * 100) : 0;
    return (
        <div style={{ height: 8, background: 'var(--p-color-border, #e1e1e1)', borderRadius: 999, overflow: 'hidden' }}>
            <div style={{ height: 8, width: `${pct}%`, background: 'var(--p-color-bg-fill-brand, #008060)', borderRadius: 999, transition: 'width .2s' }} />
        </div>
    );
}

function StepRow({
    title,
    detail,
    done,
    action,
}: {
    title: string;
    detail: string;
    done: boolean;
    action: { label: string; href?: string; onClick?: () => void; disabled?: boolean };
}) {
    return (
        <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
            <s-stack direction="inline" alignItems="center" gap="small">
                <s-badge tone={done ? 'success' : undefined}>{done ? 'Done' : 'Pending'}</s-badge>
                <s-stack direction="block" gap="small-500">
                    <s-text fontWeight="bold">{title}</s-text>
                    <s-text color="subdued">{detail}</s-text>
                </s-stack>
            </s-stack>
            {action.href ? (
                <s-button variant={done ? 'tertiary' : 'primary'} href={action.href}>
                    {action.label}
                </s-button>
            ) : (
                <s-button variant={done ? 'tertiary' : 'primary'} onClick={action.onClick} disabled={action.disabled || undefined}>
                    {action.label}
                </s-button>
            )}
        </s-stack>
    );
}
