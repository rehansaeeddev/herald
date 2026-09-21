import { useEffect, useState } from 'react';

import { ApiError } from '../lib/api';
import { toastError, toastSuccess } from '../lib/toast';
import { TextInput } from '../components/TextInput';
import { useSaveSettings, useSettings, type MessagingPolicy } from './settings/api';

const DEFAULTS: MessagingPolicy = {
    allow_utility: true,
    allow_marketing: true,
    require_opt_in: true,
    quiet_hours: null,
};

/**
 * Settings (item 51) — the shop's messaging policy. Every control maps to a real
 * whatsapp_connections column that changes sending: the three consent toggles gate
 * what Inbox will send, and quiet hours makes the SendQueue postpone due sends.
 * The WhatsApp connection itself stays on the Connection page.
 */
export default function Settings() {
    const { data, isLoading, isError } = useSettings();
    const save = useSaveSettings();

    const [policy, setPolicy] = useState<MessagingPolicy>(DEFAULTS);
    const connected = data?.connected ?? false;

    // Seed the form once the policy loads (and after a save re-seeds the cache).
    useEffect(() => {
        if (data) setPolicy(data.messaging);
    }, [data]);

    const dirty = data ? JSON.stringify(policy) !== JSON.stringify(data.messaging) : false;

    function set<K extends keyof MessagingPolicy>(key: K, value: MessagingPolicy[K]) {
        setPolicy((current) => ({ ...current, [key]: value }));
    }

    async function submit() {
        try {
            await save.mutateAsync({
                ...policy,
                // Empty string clears quiet hours (the backend normalises "" → null).
                quiet_hours: (policy.quiet_hours ?? '').trim() || '',
            });
            toastSuccess('Settings saved.');
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t save your settings.');
        }
    }

    return (
        <s-page heading="Settings" inlineSize="large">
            <s-button
                slot="primaryAction"
                variant="primary"
                onClick={submit}
                loading={save.isPending || undefined}
                disabled={!connected || !dirty || undefined}
            >
                Save
            </s-button>

            <s-paragraph color="subdued">
                Control what Herald is allowed to send and when. Your WhatsApp number and connection live on the{' '}
                <s-link href="/app/connection">Connection</s-link> page.
            </s-paragraph>

            {isLoading ? (
                <s-spinner accessibilitylabel="Loading settings" />
            ) : isError ? (
                <s-banner tone="critical" heading="Couldn’t load your settings">
                    <s-paragraph>Please reload the page.</s-paragraph>
                </s-banner>
            ) : !connected ? (
                <s-banner tone="warning" heading="Connect WhatsApp to change these">
                    <s-paragraph>
                        These settings apply to your WhatsApp Business connection. Connect it first, then come back.
                    </s-paragraph>
                    <s-button variant="primary" href="/app/connection">
                        Go to Connection
                    </s-button>
                </s-banner>
            ) : (
                <s-section heading="Messaging policy">
                    <s-stack direction="block" gap="base">
                        <Toggle
                            label="Send utility messages"
                            help="Order confirmations, shipping updates, COD confirmations and cart recovery. Turning this off stops all of them."
                            checked={policy.allow_utility}
                            onChange={(v) => set('allow_utility', v)}
                        />
                        <Toggle
                            label="Send marketing messages"
                            help="Campaigns and promotions. Off stops them — utility messages are unaffected."
                            checked={policy.allow_marketing}
                            onChange={(v) => set('allow_marketing', v)}
                        />
                        <Toggle
                            label="Require opt-in before utility messages"
                            help="When on, utility messages only go to customers who have opted in. Marketing always requires opt-in, whatever this is set to."
                            checked={policy.require_opt_in}
                            onChange={(v) => set('require_opt_in', v)}
                        />

                        <div style={{ maxWidth: 260 }}>
                            <TextInput
                                label="Quiet hours"
                                value={policy.quiet_hours ?? ''}
                                onChange={(v) => set('quiet_hours', v)}
                                placeholder="22:00-08:00"
                                details="No sends during this window, in your store’s time zone. Leave blank for none."
                            />
                        </div>
                    </s-stack>
                </s-section>
            )}
        </s-page>
    );
}

function Toggle({
    label,
    help,
    checked,
    onChange,
}: {
    label: string;
    help: string;
    checked: boolean;
    onChange: (value: boolean) => void;
}) {
    return (
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
            <input
                type="checkbox"
                checked={checked}
                onChange={(event) => onChange(event.currentTarget.checked)}
                style={{ marginTop: 3 }}
            />
            <span>
                <span style={{ fontWeight: 600, display: 'block' }}>{label}</span>
                <span style={{ color: '#6d7175', fontSize: 13 }}>{help}</span>
            </span>
        </label>
    );
}
