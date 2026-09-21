import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { ApiError } from '../lib/api';
import { SUPPORTED_TRIGGERS, TRIGGER_LABELS, type SupportedTrigger } from '../lib/endpoints/automations';
import { toastError, toastSuccess } from '../lib/toast';
import { Modal } from '../components/Modal';
import { Select } from '../components/Select';
import { TextInput } from '../components/TextInput';
import { WhatsAppPhonePreview } from '../components/WhatsAppPhonePreview';
import { useShop } from '../lib/hooks/useShop';
import {
    useActivateAutomation,
    useApprovedTemplates,
    useAutomation,
    useDeleteAutomation,
    usePauseAutomation,
    useUpdateAutomation,
} from './automations/api';
import { statusBadge } from './automations/format';

interface StepDraft {
    template_name: string;
    delay_minutes: number;
}

const DELAYS = [
    { value: '0', label: 'Immediately' },
    { value: '30', label: 'After 30 minutes' },
    { value: '60', label: 'After 1 hour' },
    { value: '180', label: 'After 3 hours' },
    { value: '1440', label: 'After 1 day' },
    { value: '2880', label: 'After 2 days' },
];

/** Fill a template body with its own sample values, for the preview. */
function preview(body: string, samples: Record<string, string>): string {
    return body.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_m, key) => samples[key] ?? `{{${key}}}`);
}

/**
 * Automation builder (/app/automations/:id). Edits only what the backend can
 * store: name, trigger (only the three it fires — an unsupported one is switched
 * here), and a step sequence of template + delay. No conditions / frequency caps /
 * skip rules / discounts — those have no columns and no scheduler behind them.
 */
export default function AutomationBuilder() {
    const { id = '' } = useParams();
    const navigate = useNavigate();
    const { data: automation, isLoading, error } = useAutomation(id);
    const templates = useApprovedTemplates();
    const shop = useShop();

    const update = useUpdateAutomation(id);
    const activate = useActivateAutomation(id);
    const pause = usePauseAutomation(id);
    const del = useDeleteAutomation(id);

    const [name, setName] = useState('');
    const [trigger, setTrigger] = useState('');
    const [steps, setSteps] = useState<StepDraft[]>([]);
    const [confirmDelete, setConfirmDelete] = useState(false);

    // Seed the form from the loaded automation (once it arrives).
    useEffect(() => {
        if (!automation) return;
        setName(automation.name);
        setTrigger(automation.trigger_supported ? automation.trigger : '');
        const seeded = automation.steps.length
            ? automation.steps.map((s) => ({ template_name: s.template_name ?? '', delay_minutes: s.delay_minutes }))
            : automation.config?.templateName
              ? [{ template_name: String(automation.config.templateName), delay_minutes: Number(automation.config.delayMinutes ?? 0) }]
              : [];
        setSteps(seeded);
    }, [automation]);

    if (isLoading) return <s-page heading="Automation"><s-spinner accessibilitylabel="Loading" /></s-page>;
    if (error || !automation) {
        const notFound = error instanceof ApiError && error.status === 404;
        return (
            <s-page heading="Automation">
                <s-section>
                    <s-banner tone="critical" heading={notFound ? 'Automation not found' : 'Couldn’t load this automation'}>
                        <s-paragraph><s-link onClick={() => navigate('/automations')}>Back to automations</s-link></s-paragraph>
                    </s-banner>
                </s-section>
            </s-page>
        );
    }

    const badge = statusBadge(automation);
    const isActive = automation.status === 'active';
    const templateList = templates.data ?? [];
    const bodyOf = (n: string) => templateList.find((t) => t.name === n);
    const validSteps = steps.filter((s) => s.template_name);

    function setStep(i: number, patch: Partial<StepDraft>) {
        setSteps((cur) => cur.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
    }

    async function save() {
        try {
            await update.mutateAsync({
                // While active the trigger is read-only (changing it needs a pause).
                name: name.trim() || automation!.name,
                trigger: !isActive && trigger ? (trigger as SupportedTrigger) : undefined,
                steps: validSteps.map((s) => ({ template_name: s.template_name, delay_minutes: s.delay_minutes })),
            });
            toastSuccess('Saved.');
        } catch (e) {
            toastError(e instanceof ApiError ? e.message : 'Couldn’t save.');
        }
    }

    async function turnOn() {
        await save();
        try {
            await activate.mutateAsync();
            toastSuccess(`${name || automation!.name} is live.`);
        } catch (e) {
            toastError(e instanceof ApiError ? e.message : 'Couldn’t turn it on.');
        }
    }

    async function turnOff() {
        try {
            await pause.mutateAsync();
            toastSuccess('Turned off.');
        } catch (e) {
            toastError(e instanceof ApiError ? e.message : 'Couldn’t turn it off.');
        }
    }

    async function runDelete() {
        try {
            await del.mutateAsync();
            toastSuccess('Automation deleted.');
            navigate('/automations');
        } catch (e) {
            toastError(e instanceof ApiError ? e.message : 'Couldn’t delete.');
        }
    }

    return (
        <s-page heading={automation.name} inlineSize="large">
            <s-button slot="secondary-actions" onClick={() => navigate('/automations')}>Back to automations</s-button>

            <s-section>
                <s-stack direction="inline" gap="small-200" alignItems="center">
                    <s-badge tone={badge.tone}>{badge.label}</s-badge>
                    <s-text color="subdued">{TRIGGER_LABELS[automation.trigger] ?? automation.trigger}</s-text>
                </s-stack>
            </s-section>

            {!automation.trigger_supported ? (
                <s-section>
                    <s-banner tone="warning" heading="Trigger not available yet">
                        <s-paragraph>Herald can’t fire “{TRIGGER_LABELS[automation.trigger] ?? automation.trigger}” yet. Switch this automation to a trigger below and save to turn it on — or delete it.</s-paragraph>
                    </s-banner>
                </s-section>
            ) : null}

            <s-section heading="Settings">
                <s-stack direction="block" gap="base">
                    <TextInput label="Name" value={name} onChange={setName} />
                    {isActive ? (
                        <div>
                            <s-text fontWeight="bold">When this happens</s-text>
                            <div style={{ margin: '2px 0' }}><s-text>{TRIGGER_LABELS[automation.trigger] ?? automation.trigger}</s-text></div>
                            <s-text color="subdued">Turn it off to change the trigger — otherwise messages already queued under it would still send.</s-text>
                        </div>
                    ) : (
                        <Select
                            label="When this happens"
                            value={trigger}
                            onChange={setTrigger}
                            options={[
                                ...(automation.trigger_supported ? [] : [{ value: '', label: 'Choose a supported trigger' }]),
                                ...SUPPORTED_TRIGGERS.map((t) => ({ value: t, label: TRIGGER_LABELS[t] })),
                            ]}
                        />
                    )}
                </s-stack>
            </s-section>

            <s-section heading="Messages">
                <s-stack direction="block" gap="base">
                    <s-text color="subdued">Editing messages affects future sends only — anything already queued goes out as scheduled.</s-text>
                    {steps.length === 0 ? <s-text color="subdued">No messages yet. Add the first one below.</s-text> : null}
                    {steps.map((step, i) => {
                        const t = bodyOf(step.template_name);
                        return (
                            <div key={i} style={{ border: '1px solid var(--p-color-border, #e1e1e1)', borderRadius: 10, padding: 12 }}>
                                <s-stack direction="inline" gap="small-200" alignItems="center">
                                    <s-text fontWeight="bold">Step {i + 1}</s-text>
                                    <s-button variant="tertiary" tone="critical" onClick={() => setSteps((cur) => cur.filter((_, idx) => idx !== i))}>Remove</s-button>
                                </s-stack>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8 }}>
                                    <div style={{ flex: '1 1 280px', minWidth: 240 }}>
                                        <s-stack direction="block" gap="small-200">
                                            <Select
                                                label="Template"
                                                value={step.template_name}
                                                onChange={(v) => setStep(i, { template_name: v })}
                                                options={[{ value: '', label: '— pick a template —' }, ...templateList.map((tpl) => ({ value: tpl.name, label: `${tpl.name} · ${tpl.language}` }))]}
                                            />
                                            <Select
                                                label={i === 0 ? 'Send' : 'After the previous step'}
                                                value={String(step.delay_minutes)}
                                                onChange={(v) => setStep(i, { delay_minutes: Number(v) })}
                                                options={DELAYS}
                                            />
                                        </s-stack>
                                    </div>
                                    {t ? (
                                        <div style={{ flex: '1 1 240px', minWidth: 220 }}>
                                            <WhatsAppPhonePreview businessName={shop.data?.name ?? 'Your store'} body={preview(t.body, t.sample_values)} footer={t.footer ?? undefined} buttons={(t.buttons ?? []).map((b) => b.text)} />
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        );
                    })}
                    <div>
                        <s-button variant="tertiary" onClick={() => setSteps((cur) => [...cur, { template_name: '', delay_minutes: cur.length === 0 ? 0 : 1440 }])}>+ Add message</s-button>
                    </div>
                </s-stack>
            </s-section>

            <s-section>
                <s-stack direction="inline" gap="small-200">
                    <s-button variant="primary" onClick={save} loading={update.isPending || undefined}>Save</s-button>
                    {automation.status === 'active' ? (
                        <s-button tone="critical" onClick={turnOff} loading={pause.isPending || undefined}>Turn off</s-button>
                    ) : (
                        <s-button onClick={turnOn} loading={activate.isPending || update.isPending || undefined} disabled={validSteps.length === 0 || !trigger || undefined}>Turn on</s-button>
                    )}
                    <s-button variant="tertiary" tone="critical" onClick={() => setConfirmDelete(true)}>Delete</s-button>
                </s-stack>
            </s-section>

            <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} heading="Delete this automation?">
                <s-stack direction="block" gap="base">
                    <s-paragraph>This removes the automation and its steps. Messages already sent are unaffected.</s-paragraph>
                    <s-stack direction="inline" gap="small-200">
                        <s-button variant="primary" tone="critical" onClick={runDelete} loading={del.isPending || undefined}>Delete</s-button>
                        <s-button variant="tertiary" onClick={() => setConfirmDelete(false)}>Keep</s-button>
                    </s-stack>
                </s-stack>
            </Modal>
        </s-page>
    );
}
