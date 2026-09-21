import { useEffect, useMemo, useState } from 'react';

import { ApiError } from '../../lib/api';
import { toastError, toastSuccess } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { Select } from '../../components/Select';
import { TextInput } from '../../components/TextInput';
import { WhatsAppPhonePreview } from '../../components/WhatsAppPhonePreview';
import { useShop } from '../../lib/hooks/useShop';
import { useScheduleCampaign, useSendCampaign, useSampleRecipient, useSendableTemplates, type Campaign, type SendableTemplate } from './api';
import {
    CONTACT_FIELDS,
    DEFAULT_FALLBACK,
    allMapped,
    fillBody,
    fixedValueProblems,
    type ContactField,
    type VarMapping,
    type VariableMap,
} from './variables';

const SAMPLE_NAME = 'Olivia Martin';

/** Build a sensible first-pass mapping for a template's body variables. */
function defaultMapping(template: SendableTemplate): VariableMap {
    const map: VariableMap = {};
    for (const variable of template.send_spec?.body_vars ?? []) {
        const lower = variable.toLowerCase();
        if (/full[_ ]?name/.test(lower)) map[variable] = { source: 'contact_field', field: 'full_name' };
        else if (/first|^name$|customer/.test(lower)) map[variable] = { source: 'contact_field', field: 'first_name' };
        else if (/shop|store/.test(lower)) map[variable] = { source: 'contact_field', field: 'shop_name' };
        else map[variable] = { source: 'fixed', value: template.sample_values?.[variable] ?? '' };
    }
    return map;
}

export function SendCampaignModal({ campaign, onClose }: { campaign: Campaign | null; onClose: () => void }) {
    const templates = useSendableTemplates();
    const shop = useShop();
    const send = useSendCampaign(String(campaign?.id ?? ''));
    const schedule = useScheduleCampaign(String(campaign?.id ?? ''));

    const [templateName, setTemplateName] = useState('');
    const [mapping, setMapping] = useState<VariableMap>({});
    const [fallback, setFallback] = useState(DEFAULT_FALLBACK);
    const [when, setWhen] = useState<'now' | 'later'>('now');
    const [scheduleAt, setScheduleAt] = useState('');

    const list = templates.data ?? [];
    const selected = useMemo(() => list.find((t) => t.name === templateName) ?? null, [list, templateName]);
    const bodyVars = selected?.send_spec?.body_vars ?? [];
    const recipientCount = campaign?.recipient_count ?? 0;

    const sample = useSampleRecipient(campaign?.segment_id ?? null, campaign !== null);
    const sampleContact = { name: sample.data?.name ?? SAMPLE_NAME };
    const shopName = shop.data?.name ?? 'Your store';

    // Pick a template when the modal opens: the campaign's own if it's still
    // sendable, else the first available one.
    useEffect(() => {
        if (!campaign || list.length === 0) return;
        const preferred = list.find((t) => t.name === campaign.template_name);
        setTemplateName((current) => (list.some((t) => t.name === current) ? current : (preferred ?? list[0]).name));
    }, [campaign, list]);

    // Seed the mapping when the selected template changes: reuse the campaign's
    // saved mapping if it's for this template, otherwise a sensible default.
    useEffect(() => {
        if (!selected) return;
        if (campaign?.template_name === selected.name && campaign.template_variables) {
            setMapping(campaign.template_variables);
        } else {
            setMapping(defaultMapping(selected));
        }
        setFallback(campaign?.variable_fallback ?? DEFAULT_FALLBACK);
    }, [selected, campaign]);

    function setEntry(variable: string, entry: VarMapping) {
        setMapping((current) => ({ ...current, [variable]: entry }));
    }

    // Fixed-value problems (per variable) + a fallback problem, mirroring the server.
    const fixedProblems = useMemo(() => {
        const out: Record<string, string[]> = {};
        for (const variable of bodyVars) {
            const entry = mapping[variable];
            if (entry?.source === 'fixed') out[variable] = fixedValueProblems(entry.value ?? '');
        }
        return out;
    }, [bodyVars, mapping]);

    const usesNameField = bodyVars.some((v) => {
        const field = mapping[v];
        return field?.source === 'contact_field' && (field.field === 'first_name' || field.field === 'full_name');
    });
    const fallbackProblems = usesNameField ? fixedValueProblems(fallback) : [];

    const hasProblems =
        Object.values(fixedProblems).some((p) => p.length > 0) || fallbackProblems.length > 0;

    const noTemplates = !templates.isLoading && list.length === 0;
    const noRecipients = recipientCount === 0;
    const busy = send.isPending || schedule.isPending;

    const canSubmit =
        selected !== null &&
        !noRecipients &&
        allMapped(bodyVars, mapping) &&
        !hasProblems &&
        (when === 'now' || scheduleAt !== '');

    async function submit() {
        if (!campaign || !selected) return;
        const payload = {
            template_name: selected.name,
            language: selected.language,
            template_variables: mapping,
            fallback,
        };
        try {
            if (when === 'later') {
                await schedule.mutateAsync({ ...payload, scheduled_at: new Date(scheduleAt).toISOString() });
                toastSuccess('Campaign scheduled.');
            } else {
                await send.mutateAsync(payload);
                toastSuccess('Campaign is sending — recipients will receive it shortly.');
            }
            onClose();
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Send failed.');
        }
    }

    const previewBody = selected ? fillBody(selected.body, bodyVars, mapping, sampleContact, shopName, fallback) : '';
    const usingRealSample = Boolean(sample.data?.name);

    return (
        <Modal open={campaign !== null} onClose={onClose} heading="Send campaign" width={760}>
            <div style={{ maxHeight: '72vh', overflowY: 'auto' }}>
                {campaign ? (
                    <s-stack direction="block" gap="base">
                        <s-text color="subdued">
                            Audience: {noRecipients ? 'no opted-in contacts yet' : `${recipientCount.toLocaleString()} opted-in recipient${recipientCount === 1 ? '' : 's'}`}
                        </s-text>

                        <s-banner tone="info">
                            <s-paragraph>Only contacts with a documented opt-in are messaged. Everyone else is skipped to protect your WhatsApp quality rating.</s-paragraph>
                        </s-banner>

                        {templates.isError ? (
                            <s-banner tone="critical" heading="Couldn’t load templates">
                                <s-paragraph>Check the WhatsApp connection and reload.</s-paragraph>
                            </s-banner>
                        ) : noTemplates ? (
                            <s-banner tone="critical" heading="No sendable templates">
                                <s-paragraph>
                                    Campaigns need an approved template with no image header or button parameters. Create one on the Templates page and wait for approval.
                                </s-paragraph>
                            </s-banner>
                        ) : noRecipients ? (
                            <s-banner tone="warning">
                                <s-paragraph>No opted-in contacts in this audience yet. Mark contacts subscribed (Contacts → select → Mark subscribed) before broadcasting.</s-paragraph>
                            </s-banner>
                        ) : (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
                                {/* Left: template + the per-variable mapping */}
                                <div style={{ flex: '1 1 340px', minWidth: 300 }}>
                                    <s-stack direction="block" gap="base">
                                        <Select
                                            label="Template"
                                            value={templateName}
                                            onChange={setTemplateName}
                                            options={list.map((t) => ({ value: t.name, label: `${t.name} · ${t.language}` }))}
                                        />

                                        {bodyVars.length === 0 ? (
                                            <s-text color="subdued">This template has no variables to fill.</s-text>
                                        ) : (
                                            <s-stack direction="block" gap="small-200">
                                                <s-text fontWeight="bold">Fill in the variables</s-text>
                                                {bodyVars.map((variable) => (
                                                    <VariableRow
                                                        key={variable}
                                                        name={variable}
                                                        entry={mapping[variable]}
                                                        problems={fixedProblems[variable] ?? []}
                                                        onChange={(entry) => setEntry(variable, entry)}
                                                    />
                                                ))}
                                            </s-stack>
                                        )}

                                        {usesNameField ? (
                                            <div>
                                                <TextInput
                                                    label="If a contact has no name, use"
                                                    value={fallback}
                                                    onChange={setFallback}
                                                    placeholder={DEFAULT_FALLBACK}
                                                />
                                                {fallbackProblems.length > 0 ? (
                                                    <s-text color="critical">Remove {fallbackProblems.join(', ')}.</s-text>
                                                ) : (
                                                    <s-text color="subdued">So nobody gets “Hi ,”.</s-text>
                                                )}
                                            </div>
                                        ) : null}

                                        <Select
                                            label="When to send"
                                            value={when}
                                            onChange={(value) => setWhen(value as 'now' | 'later')}
                                            options={[
                                                { value: 'now', label: 'Send now' },
                                                { value: 'later', label: 'Schedule for later' },
                                            ]}
                                        />
                                        {when === 'later' ? (
                                            <TextInput label="Send at" value={scheduleAt} onChange={setScheduleAt} type="datetime-local" details="Sent at this time, in your store’s time zone." />
                                        ) : null}
                                    </s-stack>
                                </div>

                                {/* Right: live preview against a real (or sample) recipient */}
                                <div style={{ flex: '1 1 260px', minWidth: 260 }}>
                                    <WhatsAppPhonePreview
                                        businessName={shopName}
                                        body={previewBody}
                                        footer={selected?.footer ?? undefined}
                                        buttons={(selected?.buttons ?? []).map((b) => b.text)}
                                    />
                                    <s-text color="subdued">
                                        Preview uses {usingRealSample ? `${sampleContact.name} from your audience` : 'a sample contact'}.
                                    </s-text>
                                </div>
                            </div>
                        )}

                        {!noTemplates && !noRecipients && !templates.isError ? (
                            <div>
                                <s-button variant="primary" onClick={submit} loading={busy || undefined} disabled={!canSubmit || undefined}>
                                    {when === 'later' ? 'Schedule' : `Send to ${recipientCount.toLocaleString()}`}
                                </s-button>
                            </div>
                        ) : null}
                    </s-stack>
                ) : null}
            </div>
        </Modal>
    );
}

function VariableRow({
    name,
    entry,
    problems,
    onChange,
}: {
    name: string;
    entry: VarMapping | undefined;
    problems: string[];
    onChange: (entry: VarMapping) => void;
}) {
    const source = entry?.source ?? 'fixed';
    return (
        <div style={{ border: '1px solid var(--p-color-border, #e1e1e1)', borderRadius: 8, padding: 10 }}>
            <s-text fontWeight="bold">{`{{${name}}}`}</s-text>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                <div style={{ flex: '0 0 150px' }}>
                    <Select
                        label="Source"
                        labelHidden
                        value={source}
                        onChange={(value) =>
                            onChange(value === 'contact_field' ? { source: 'contact_field', field: 'first_name' } : { source: 'fixed', value: '' })
                        }
                        options={[
                            { value: 'contact_field', label: 'Contact field' },
                            { value: 'fixed', label: 'Fixed text' },
                        ]}
                    />
                </div>
                <div style={{ flex: '1 1 160px' }}>
                    {source === 'contact_field' ? (
                        <Select
                            label="Field"
                            labelHidden
                            value={entry?.field ?? 'first_name'}
                            onChange={(value) => onChange({ source: 'contact_field', field: value as ContactField })}
                            options={CONTACT_FIELDS.map((field) => ({ value: field.value, label: field.label }))}
                        />
                    ) : (
                        <TextInput label={`Value for ${name}`} labelHidden value={entry?.value ?? ''} onChange={(value) => onChange({ source: 'fixed', value })} placeholder="e.g. EID20" />
                    )}
                </div>
            </div>
            {problems.length > 0 ? <s-text color="critical">Remove {problems.join(', ')}.</s-text> : null}
        </div>
    );
}
