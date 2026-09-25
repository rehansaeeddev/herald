import { Select } from '../../components/Select';
import { TextInput } from '../../components/TextInput';
import { useSaveAssistant, useSaveConsent, useSaveSending, type AssistantSettings, type BusinessDay, type Settings } from './api';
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
        case 'assistant':
            return data.connected ? <AssistantCategory data={data} /> : <ConnectFirst what="AI assistant settings" />;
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

const MODE_OPTIONS = [
    { value: 'off', label: 'Off — no AI' },
    { value: 'suggest', label: 'Suggestions only (you review and send)' },
    { value: 'auto', label: 'Auto-reply when away' },
];

const CONFIDENCE_OPTIONS = [
    { value: 'cautious', label: 'Cautious — replies only when very sure' },
    { value: 'balanced', label: 'Balanced (recommended)' },
    { value: 'confident', label: 'Confident — replies more, hands over less' },
];

const DAILY_CAPS = [0, 50, 100, 200, 500, 1000];
const PER_CONVO_CAPS = [1, 2, 3, 5, 10];
const WEEK: Array<{ key: string; label: string }> = [
    { key: 'mon', label: 'Monday' },
    { key: 'tue', label: 'Tuesday' },
    { key: 'wed', label: 'Wednesday' },
    { key: 'thu', label: 'Thursday' },
    { key: 'fri', label: 'Friday' },
    { key: 'sat', label: 'Saturday' },
    { key: 'sun', label: 'Sunday' },
];

function withCurrent(list: number[], current: number): number[] {
    return list.includes(current) ? list : [...list, current].sort((a, b) => a - b);
}

function AssistantCategory({ data }: { data: Settings }) {
    const save = useSaveAssistant();
    const form = useSaveBarForm<AssistantSettings>(data.assistant, (fields) => save.mutateAsync(fields));
    const { local, setField, errors } = form;

    return (
        <form data-save-bar onSubmit={form.onSubmit} onReset={form.onReset}>
            <s-stack direction="block" gap="large">
                <SettingCard
                    heading="Assistant"
                    description="How the AI helps with WhatsApp. It only answers from your FAQ and each customer’s own order — never invents prices, dates, refunds or discounts — and hands the chat to you when it isn’t sure."
                >
                    <div style={{ maxWidth: 380 }}>
                        <Select label="Mode" value={local.mode} onChange={(v) => setField('mode', v as AssistantSettings['mode'])} options={MODE_OPTIONS} />
                        <FieldError message={errors.mode} />
                    </div>
                </SettingCard>

                <SettingCard
                    heading="Auto-reply hours"
                    description="With Auto-reply on, the assistant answers while you’re away — outside your business hours, or whenever Away is on."
                >
                    <Toggle
                        label="Away now"
                        help="Force the assistant to answer even during business hours."
                        checked={local.away}
                        onChange={(v) => setField('away', v)}
                    />
                    <BusinessHours value={local.business_hours} onChange={(v) => setField('business_hours', v)} />
                </SettingCard>

                <SettingCard heading="How sure before it replies" description="Below this, the assistant hands the chat to you instead of guessing.">
                    <div style={{ maxWidth: 440 }}>
                        <Select label="Confidence" value={local.confidence} onChange={(v) => setField('confidence', v as AssistantSettings['confidence'])} options={CONFIDENCE_OPTIONS} />
                        <FieldError message={errors.confidence} />
                    </div>
                </SettingCard>

                <SettingCard
                    heading="Knowledge (FAQ)"
                    description="The facts the assistant may answer from — shipping, returns, payment, policies. It answers nothing outside this or the customer’s own order."
                >
                    <Textarea label="FAQ" value={local.knowledge ?? ''} onChange={(v) => setField('knowledge', v)} rows={8} placeholder="e.g. We deliver across Pakistan in 3-5 working days. Returns accepted within 7 days. We accept COD and card." />
                    <FieldError message={errors.knowledge} />
                </SettingCard>

                <SettingCard
                    heading="When it hands over"
                    description="The assistant hands a chat to you when it isn’t sure, or the customer asks for a person. You can send one holding message so they know you’ll follow up."
                >
                    <Toggle
                        label="Send a holding message on handoff"
                        help="One message per away period. Say you’re closed and when you reopen — never “let me check”."
                        checked={local.holding_enabled}
                        onChange={(v) => setField('holding_enabled', v)}
                    />
                    {local.holding_enabled ? (
                        <Textarea label="Holding message" value={local.holding_message ?? ''} onChange={(v) => setField('holding_message', v)} rows={3} placeholder="We’re closed right now and reply from 10am. We’ll get back to you soon." />
                    ) : null}
                </SettingCard>

                <SettingCard
                    heading="Disclosure"
                    description="The first automated message tells the customer they’re chatting with an assistant. You can reword it, but it can’t be removed."
                >
                    <Textarea label="Greeting" value={local.greeting ?? ''} onChange={(v) => setField('greeting', v)} rows={2} placeholder="You’re chatting with our automated assistant — a team member steps in when needed." />
                </SettingCard>

                <SettingCard heading="Limits" description="Caps how many auto-replies go out, to protect cost and avoid loops.">
                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                        <div style={{ maxWidth: 200 }}>
                            <Select
                                label="Per day (whole store)"
                                value={String(local.daily_cap)}
                                onChange={(v) => setField('daily_cap', Number(v))}
                                options={withCurrent(DAILY_CAPS, local.daily_cap).map((n) => ({ value: String(n), label: n === 0 ? 'Off (0)' : `${n} / day` }))}
                            />
                        </div>
                        <div style={{ maxWidth: 200 }}>
                            <Select
                                label="Per conversation"
                                value={String(local.per_conversation_cap)}
                                onChange={(v) => setField('per_conversation_cap', Number(v))}
                                options={withCurrent(PER_CONVO_CAPS, local.per_conversation_cap).map((n) => ({ value: String(n), label: `${n} / chat` }))}
                            />
                        </div>
                    </div>
                </SettingCard>

                <SettingCard heading="Turn AI off now" description="A single switch that stops all automated replies immediately, without changing your mode above.">
                    <Toggle
                        label="Emergency stop"
                        help="When on, the assistant sends nothing until you turn it back off."
                        checked={local.kill}
                        onChange={(v) => setField('kill', v)}
                    />
                </SettingCard>
            </s-stack>
        </form>
    );
}

const TIME_STYLE: React.CSSProperties = {
    padding: '6px 8px',
    borderRadius: 8,
    border: '1px solid var(--p-color-border, #e1e1e1)',
    fontFamily: 'inherit',
    fontSize: 14,
};

function BusinessHours({ value, onChange }: { value: Record<string, BusinessDay> | null; onChange: (v: Record<string, BusinessDay> | null) => void }) {
    const hours = value ?? {};

    function setDay(day: string, next: BusinessDay | null): void {
        const copy: Record<string, BusinessDay> = { ...hours };
        if (next) copy[day] = next;
        else delete copy[day];
        onChange(Object.keys(copy).length > 0 ? copy : null);
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            <s-text color="subdued">Business hours — when your team is available. The assistant covers the rest.</s-text>
            {WEEK.map(({ key, label }) => {
                const open = hours[key];
                return (
                    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 130 }}>
                            <input
                                type="checkbox"
                                checked={Boolean(open)}
                                onChange={(e) => setDay(key, e.target.checked ? { open: '09:00', close: '18:00' } : null)}
                            />
                            {label}
                        </label>
                        {open ? (
                            <>
                                <input type="time" value={open.open} onChange={(e) => setDay(key, { ...open, open: e.target.value })} style={TIME_STYLE} />
                                <span style={{ color: '#6d7175' }}>to</span>
                                <input type="time" value={open.close} onChange={(e) => setDay(key, { ...open, close: e.target.value })} style={TIME_STYLE} />
                            </>
                        ) : (
                            <span style={{ color: '#6d7175', fontSize: 13 }}>Closed — assistant covers this day</span>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

function Textarea({ label, value, onChange, rows = 4, placeholder }: { label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
    return (
        <label style={{ display: 'block' }}>
            <span style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>{label}</span>
            <textarea
                value={value}
                onChange={(e) => onChange(e.target.value)}
                rows={rows}
                placeholder={placeholder}
                style={{
                    width: '100%',
                    resize: 'vertical',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--p-color-border, #e1e1e1)',
                    fontFamily: 'inherit',
                    fontSize: 14,
                    lineHeight: 1.5,
                }}
            />
        </label>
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
