import { useEffect, useMemo, useState } from 'react';

import { ApiError } from '../../lib/api';
import { toastError, toastSuccess } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { Select } from '../../components/Select';
import { TemplateParamFields } from '../inbox/TemplateParamFields';
import { buildTemplateComponents, initParamValues, paramsComplete, type ParamValues } from '../inbox/templateSend';
import type { Template } from '../../lib/endpoints/templates';
import { useApprovedTemplates, useCodConfirm, useRecoverCheckout } from './api';

/** Who the modal is sending to — a checkout to recover, or a COD order to confirm. */
export interface SendTarget {
    id: number;
    name: string;
    subtitle: string;
    kind: 'recovery' | 'cod';
}

/**
 * Send an approved template to one checkout (recovery) or one COD order
 * (confirmation). Reuses the Inbox's send machinery: TemplateParamFields collects
 * exactly the params the chosen template's send_spec needs, and
 * buildTemplateComponents turns them into the WhatsApp `components` array the
 * backend passes straight to Meta — so params always match the template.
 */
export function SendRecoveryModal({ target, onClose }: { target: SendTarget | null; onClose: () => void }) {
    const templates = useApprovedTemplates();
    const recover = useRecoverCheckout();
    const cod = useCodConfirm();
    const isCod = target?.kind === 'cod';

    const [templateName, setTemplateName] = useState('');
    const [params, setParams] = useState<ParamValues>(() => initParamValues(undefined));

    const list = templates.data ?? [];
    const selected = useMemo<Template | null>(() => list.find((t) => t.name === templateName) ?? null, [list, templateName]);

    // Pick the first template when the modal opens for a new target.
    useEffect(() => {
        if (target) setTemplateName((cur) => (list.some((t) => t.name === cur) ? cur : (list[0]?.name ?? '')));
    }, [target, list]);

    // Seed params from the selected template's spec + sample values + the name.
    useEffect(() => {
        if (selected) setParams(initParamValues(selected.send_spec, selected.sample_values, target?.name));
    }, [selected, target]);

    const noTemplates = !templates.isLoading && list.length === 0;
    const incomplete = !selected || !paramsComplete(selected.send_spec, params);
    const busy = recover.isPending || cod.isPending;

    async function submit() {
        if (!target || !selected) return;
        const vars = {
            id: target.id,
            template: selected.name,
            language: selected.language,
            components: buildTemplateComponents(selected.send_spec, params),
        };
        try {
            if (isCod) await cod.mutateAsync(vars);
            else await recover.mutateAsync(vars);
            toastSuccess(isCod ? 'Confirmation request sent.' : 'Recovery message sent.');
            onClose();
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Send failed.');
        }
    }

    return (
        <Modal open={target !== null} onClose={onClose} heading={isCod ? 'Request COD confirmation' : 'Send recovery message'} width={640}>
            {target ? (
                <s-stack direction="block" gap="base">
                    <div>
                        <s-text fontWeight="bold">{target.name}</s-text>
                        <div>
                            <s-text color="subdued">{target.subtitle}</s-text>
                        </div>
                    </div>

                    <s-banner tone={isCod ? 'info' : 'warning'}>
                        <s-paragraph>
                            {isCod
                                ? 'Sends a confirmation template; the customer’s yes/no reply updates the order automatically.'
                                : 'Only message customers who expect to hear from you on WhatsApp. This goes out as an approved template.'}
                        </s-paragraph>
                    </s-banner>

                    {templates.isError ? (
                        <s-banner tone="critical" heading="Couldn’t load templates">
                            <s-paragraph>Check the WhatsApp connection (the token may have expired) and reload.</s-paragraph>
                        </s-banner>
                    ) : noTemplates ? (
                        <s-banner tone="critical" heading="No approved templates">
                            <s-paragraph>Create a template and get it approved on the Templates page first.</s-paragraph>
                        </s-banner>
                    ) : (
                        <>
                            <Select
                                label="Template"
                                value={templateName}
                                onChange={setTemplateName}
                                options={list.map((t) => ({ value: t.name, label: `${t.name} · ${t.language}` }))}
                            />
                            <TemplateParamFields spec={selected?.send_spec} values={params} onChange={setParams} />
                        </>
                    )}

                    {!noTemplates && !templates.isError ? (
                        <div>
                            <s-button variant="primary" onClick={submit} loading={busy || undefined} disabled={incomplete || undefined}>
                                {isCod ? 'Send request' : 'Send'}
                            </s-button>
                        </div>
                    ) : null}
                </s-stack>
            ) : null}
        </Modal>
    );
}
