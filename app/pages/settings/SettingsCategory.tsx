import { Select } from '../../components/Select';
import { TextInput } from '../../components/TextInput';
import { useSaveConsent, useSaveSending, type Settings } from './api';
import { FieldError, FooterBand, InfoRow, Row, Rows, SettingCard, Toggle } from './ui';
import { useSaveBarForm } from './useSaveBarForm';

/** Render the content for one category. */
export function CategoryContent({ category, data }: { category: string; data: Settings }) {
    switch (category) {
        case 'general':
            return <GeneralCategory data={data} />;
        case 'whatsapp':
            return <WhatsappCategory data={data} />;
        case 'sending':
            return data.connected ? <SendingCategory data={data} /> : <ConnectFirst what="sending settings" />;
        case 'consent':
            return data.connected ? <ConsentCategory data={data} /> : <ConnectFirst what="consent settings" />;
        case 'billing':
            return <BillingCategory />;
        case 'data':
            return <DataCategory />;
        case 'resources':
            return <ResourcesCategory />;
        default:
            return null;
    }
}

function ConnectFirst({ what }: { what: string }) {
    return (
        <s-banner tone="warning" heading="Connect WhatsApp to change these">
            <s-paragraph>Your {what} apply to your WhatsApp Business connection. Connect it first, then come back.</s-paragraph>
            <s-button variant="primary" href="/app/connection">
                Go to Connection
            </s-button>
        </s-banner>
    );
}

function GeneralCategory({ data }: { data: Settings }) {
    const g = data.general;
    return (
        <SettingCard heading="Store details" description="Synced from Shopify — change these in your Shopify admin.">
            <InfoRow label="Store name" value={g.store_name || '—'} />
            <InfoRow label="Domain" value={g.domain} />
            <InfoRow label="Currency" value={g.currency || '—'} />
            <InfoRow label="Time zone" value={g.timezone || '—'} />
            <FooterBand note="To change your time zone or currency," linkLabel="go to Shopify settings" href="shopify://admin/settings/general" />
        </SettingCard>
    );
}

function WhatsappCategory({ data }: { data: Settings }) {
    const w = data.whatsapp;
    const connected = data.connected;
    return (
        <SettingCard heading="WhatsApp Business" description="Your connected WhatsApp sender. Manage the connection itself on the Connection page.">
            <s-stack direction="inline" gap="small-200" alignItems="center">
                <s-badge tone={connected ? 'success' : undefined}>{connected ? 'Connected' : 'Not connected'}</s-badge>
            </s-stack>
            {connected ? (
                <>
                    <InfoRow label="Number" value={w.phone_number || '—'} />
                    <InfoRow label="Display name" value={w.display_name || '—'} />
                </>
            ) : null}
            <Rows>
                <Row
                    icon="chat"
                    title={connected ? 'Manage connection' : 'Connect WhatsApp'}
                    subtitle={connected ? 'Reconnect, test numbers, disconnect' : 'Link your WhatsApp Business number'}
                    to="/connection"
                    divider={false}
                />
            </Rows>
        </SettingCard>
    );
}

const EXPIRY_HOURS = [1, 2, 4, 6, 8, 12, 24, 48, 72];

function SendingCategory({ data }: { data: Settings }) {
    const save = useSaveSending();
    const form = useSaveBarForm(data.sending, (fields) => save.mutateAsync(fields));
    const { local, setField, errors } = form;

    const expiryOptions = (EXPIRY_HOURS.includes(local.message_expiry_hours) ? EXPIRY_HOURS : [...EXPIRY_HOURS, local.message_expiry_hours].sort((a, b) => a - b)).map(
        (h) => ({ value: String(h), label: `${h} hour${h === 1 ? '' : 's'}` }),
    );

    return (
        <form data-save-bar onSubmit={form.onSubmit} onReset={form.onReset}>
            <s-stack direction="block" gap="large">
                <SettingCard heading="Message types" description="Which categories of WhatsApp messages Herald may send.">
                    <Toggle
                        label="Utility messages"
                        help="Order confirmations, shipping updates, COD confirmations and cart recovery. Off stops all of them."
                        checked={local.allow_utility}
                        onChange={(v) => setField('allow_utility', v)}
                    />
                    <Toggle
                        label="Marketing messages"
                        help="Campaigns and promotions. Off stops them — utility messages are unaffected."
                        checked={local.allow_marketing}
                        onChange={(v) => setField('allow_marketing', v)}
                    />
                </SettingCard>

                <SettingCard heading="Quiet hours" description="Herald holds sends during this window and delivers them when it ends.">
                    <div style={{ maxWidth: 260 }}>
                        <TextInput
                            label="Quiet hours"
                            labelHidden
                            value={local.quiet_hours ?? ''}
                            onChange={(v) => setField('quiet_hours', v)}
                            placeholder="22:00-08:00"
                            details="24-hour time, in your store’s time zone. Leave blank for none."
                        />
                        <FieldError message={errors.quiet_hours} />
                    </div>
                </SettingCard>

                <SettingCard heading="Message expiry" description="How long a queued message stays valid before it’s dropped as too old to send.">
                    <div style={{ maxWidth: 220 }}>
                        <Select
                            label="Message expiry"
                            labelHidden
                            value={String(local.message_expiry_hours)}
                            onChange={(v) => setField('message_expiry_hours', Number(v))}
                            options={expiryOptions}
                        />
                        <FieldError message={errors.message_expiry_hours} />
                    </div>
                </SettingCard>
            </s-stack>
        </form>
    );
}

function ConsentCategory({ data }: { data: Settings }) {
    const save = useSaveConsent();
    const form = useSaveBarForm(data.consent, (fields) => save.mutateAsync(fields));

    return (
        <s-stack direction="block" gap="large">
            <form data-save-bar onSubmit={form.onSubmit} onReset={form.onReset}>
                <SettingCard heading="Opt-in" description="Whether a customer must opt in before Herald sends them utility messages.">
                    <Toggle
                        label="Require opt-in before utility messages"
                        help="When on, utility messages only reach customers who have opted in. Marketing always requires opt-in, whatever this is set to."
                        checked={form.local.require_opt_in}
                        onChange={(v) => form.setField('require_opt_in', v)}
                    />
                </SettingCard>
            </form>

            <SettingCard heading="How customers opt in" description="Herald records consent from the checkout marketing checkbox and from a customer messaging you first.">
                <s-paragraph color="subdued">
                    Customers opt out any time by replying STOP, and opt back in with START — Herald handles both automatically and records who
                    changed and when.
                </s-paragraph>
                <Rows>
                    <Row icon="person" title="Contacts &amp; consent" subtitle="See and change each customer’s consent" to="/contacts" divider={false} />
                </Rows>
            </SettingCard>
        </s-stack>
    );
}

function BillingCategory() {
    return (
        <SettingCard heading="Plan and billing" description="Your Herald subscription, charged through Shopify.">
            <Rows>
                <Row icon="credit-card" title="Plan and billing" subtitle="View your plan, usage and change plan" to="/billing" divider={false} />
            </Rows>
        </SettingCard>
    );
}

function DataCategory() {
    return (
        <SettingCard heading="Data and privacy" description="What Herald stores, and how to export or remove it.">
            <s-paragraph color="subdued">
                Herald stores your contacts, WhatsApp conversations and messages, and the orders and checkouts it acts on. When you uninstall,
                each customer’s data is redacted in line with Shopify’s GDPR webhooks.
            </s-paragraph>
            <Rows>
                <Row icon="person" title="Export a customer’s data" subtitle="Download everything Herald holds for one contact" to="/contacts" />
                <Row icon="lock" title="On uninstall" subtitle="Customer data is redacted automatically (GDPR)" divider={false} />
            </Rows>
        </SettingCard>
    );
}

function ResourcesCategory() {
    return (
        <SettingCard heading="Resources" description="Where to look when you need to check what happened.">
            <Rows>
                <Row icon="clipboard" title="Activity log" subtitle="Every send, reply and system event" to="/activity" divider={false} />
            </Rows>
        </SettingCard>
    );
}
