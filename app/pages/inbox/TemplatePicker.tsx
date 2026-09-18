import { useRef, useState } from 'react';

import { useApprovedTemplates, type ApiTemplate } from './api';
import { TemplateParamFields } from './TemplateParamFields';
import { buildTemplateComponents, hasNoParams, initParamValues, paramsComplete, type ParamValues } from './templateSend';

const EMPTY: ParamValues = { headerMedia: '', headerText: '', body: {}, buttons: {} };

/**
 * Template picker — the re-engagement path (works even when the 24h window is
 * closed). Lists approved templates; a no-variable template sends straight away,
 * one with variables shows TemplateParamFields (prefilled). All approved
 * templates are listed — a consent-blocked send is refused by the backend and
 * its message shown, rather than hiding the template.
 */
export function TemplatePicker({
    modalId,
    customerName,
    onSend,
}: {
    modalId: string;
    customerName?: string | null;
    onSend: (template: ApiTemplate, components: unknown[]) => void;
}) {
    const { data: templates = [], isLoading } = useApprovedTemplates();
    const [selected, setSelected] = useState<ApiTemplate | null>(null);
    const [values, setValues] = useState<ParamValues>(EMPTY);
    // s-modal only closes via the invoker command API — click a hidden
    // command="hide" button to close it programmatically after a send.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const closeRef = useRef<any>(null);
    const close = () => closeRef.current?.click();

    function pick(template: ApiTemplate) {
        if (hasNoParams(template.send_spec)) {
            onSend(template, []);
            close();
            return;
        }
        setSelected(template);
        setValues(initParamValues(template.send_spec, template.sample_values, customerName));
    }

    function send() {
        if (!selected) return;
        onSend(selected, buildTemplateComponents(selected.send_spec, values));
        setSelected(null);
        close();
    }

    return (
        <s-modal id={modalId} heading="Send a template">
            <s-button ref={closeRef} command="hide" commandFor={modalId} hidden>
                close
            </s-button>
            {isLoading ? (
                <s-spinner accessibilitylabel="Loading templates" />
            ) : selected ? (
                <s-stack direction="block" gap="base">
                    <s-text color="subdued">{`${selected.name} · ${selected.category} · ${selected.language}`}</s-text>
                    <s-box background="subdued" borderRadius="base" padding="small">
                        <s-text>{selected.body}</s-text>
                    </s-box>
                    <TemplateParamFields spec={selected.send_spec} values={values} onChange={setValues} />
                </s-stack>
            ) : templates.length === 0 ? (
                <s-paragraph color="subdued">
                    No approved templates yet. Create one and get it approved on the Templates page.
                </s-paragraph>
            ) : (
                <s-stack direction="block" gap="small-300">
                    <s-text color="subdued">Templates deliver even when the 24-hour window is closed.</s-text>
                    {templates.map((template) => (
                        <button
                            key={template.id}
                            type="button"
                            onClick={() => pick(template)}
                            style={{
                                all: 'unset',
                                cursor: 'pointer',
                                display: 'block',
                                padding: 10,
                                border: '1px solid var(--p-color-border, #e1e1e1)',
                                borderRadius: 8,
                            }}
                        >
                            <div style={{ fontWeight: 600 }}>{template.name}</div>
                            <div style={{ color: '#6d7175', fontSize: 13 }}>
                                {template.category} · {template.language}
                                {template.send_spec.body_vars.length
                                    ? ` · ${template.send_spec.body_vars.length} variable${template.send_spec.body_vars.length > 1 ? 's' : ''}`
                                    : ''}
                            </div>
                        </button>
                    ))}
                </s-stack>
            )}

            {selected ? (
                <>
                    <s-button slot="secondaryActions" onClick={() => setSelected(null)}>
                        Back
                    </s-button>
                    <s-button
                        slot="primaryAction"
                        onClick={send}
                        disabled={paramsComplete(selected.send_spec, values) ? undefined : true}
                    >
                        Send template
                    </s-button>
                </>
            ) : (
                <s-button slot="secondaryActions" command="hide" commandFor={modalId}>
                    Cancel
                </s-button>
            )}
        </s-modal>
    );
}
