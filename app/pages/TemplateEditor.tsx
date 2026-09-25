import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { ApiError } from '../lib/api';
import { toastError, toastSuccess } from '../lib/toast';
import { Select } from '../components/Select';
import { TextInput } from '../components/TextInput';
import { Toolbar } from '../components/Toolbar';
import { WhatsAppPhonePreview } from '../components/WhatsAppPhonePreview';
import { useIsMobile } from '../lib/responsive';
import {
    BUTTON_TYPE_LABEL,
    BUTTON_VALUE_FIELD,
    CATEGORY_OPTIONS,
    HEADER_FORMAT_LABEL,
    INSERT_VARS,
    LANGUAGE_OPTIONS,
    MAX_BUTTONS,
    PREVIEW_STORE_NAME,
    STATUS_BANNER,
    STATUS_META,
    extractVariables,
    renderTemplateBody,
    sampleValueFor,
    type ButtonType,
    type TemplateButton,
} from './templates/constants';
import { hasErrors, validateFull, type FullErrors } from './templates/validation';
import { useDeleteTemplate, useSubmitTemplate, useTemplate, useUpdateTemplate, type ApiTemplate, type TemplatePayload } from './templates/api';
import { TestSendModal } from './templates/TestSendModal';
import { DeleteTemplateModal, type DeleteWarning } from './templates/DeleteTemplateModal';

const textareaStyle: CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: 140,
    padding: 8,
    borderRadius: 8,
    border: '1px solid var(--p-color-input-border, #8a8a8a)',
    background: 'var(--p-color-input-bg-surface, #fff)',
    color: 'inherit',
    font: 'inherit',
    resize: 'vertical',
};

export default function TemplateEditor() {
    const { id = '' } = useParams();
    const { data, isLoading, isError } = useTemplate(id);

    if (isLoading) {
        return (
            <s-page heading="Template">
                <s-spinner accessibilitylabel="Loading template" />
            </s-page>
        );
    }
    if (isError || !data) {
        return (
            <s-page heading="Template">
                <s-link slot="breadcrumb-actions" href="/app/templates">
                    Templates
                </s-link>
                <s-banner tone="critical" heading="Couldn’t load this template">
                    <s-paragraph>It may have been deleted. Go back to the templates list.</s-paragraph>
                </s-banner>
            </s-page>
        );
    }

    // Remount the form per template id so its state seeds cleanly from the load.
    return <EditorForm key={id} id={id} template={data} />;
}

function EditorForm({ id, template }: { id: string; template: ApiTemplate }) {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const needsExamples = searchParams.get('needs') === 'examples';
    const isMobile = useIsMobile();

    const [name, setName] = useState(template.name);
    const [category, setCategory] = useState(template.category);
    const [language, setLanguage] = useState(template.language);
    const [body, setBody] = useState(template.body);
    const [footer, setFooter] = useState(template.footer ?? '');
    const [values, setValues] = useState<Record<string, string>>(() => ({ ...template.sample_values }));
    const [buttons, setButtons] = useState<TemplateButton[]>(() =>
        (template.buttons ?? []).map((button) => ({ type: button.type as ButtonType, text: button.text, value: button.value })),
    );
    const [errors, setErrors] = useState<FullErrors>({});
    const [testOpen, setTestOpen] = useState(false);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleteWarnings, setDeleteWarnings] = useState<DeleteWarning[]>([]);

    const update = useUpdateTemplate(id);
    const submit = useSubmitTemplate(id);
    const del = useDeleteTemplate();

    const variables = useMemo(() => extractVariables(body), [body]);
    const effectiveValues = useMemo(() => {
        const out: Record<string, string> = {};
        for (const key of variables) out[key] = values[key] ?? sampleValueFor(key);
        return out;
    }, [variables, values]);

    const exampleRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (needsExamples && exampleRef.current) exampleRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, [needsExamples]);

    const status = template.status;
    const banner = STATUS_BANNER[status];

    function payload(): TemplatePayload {
        return { name: name.trim(), category, language, body, footer: footer || undefined, buttons, values: effectiveValues };
    }

    function validate(): boolean {
        const found = validateFull({ name, category, language, body, footer, buttons, values: effectiveValues });
        setErrors(found);
        return !hasErrors(found);
    }

    async function onSaveDraft() {
        if (!validate()) {
            toastError('Fix the highlighted fields first.');
            return;
        }
        try {
            await update.mutateAsync(payload());
            toastSuccess('Draft saved.');
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t save the template.');
        }
    }

    async function onSubmit() {
        if (!validate()) {
            toastError('Fix the highlighted fields first.');
            return;
        }
        try {
            await submit.mutateAsync(payload());
            toastSuccess(`“${name.trim()}” submitted to Meta for review.`);
            navigate('/templates');
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t submit the template.');
        }
    }

    function openDelete() {
        setDeleteWarnings([]);
        setDeleteOpen(true);
    }

    // First confirm probes without confirm=1: the backend either deletes (nothing
    // depends on it) or returns every reason to pause (409). If it returns reasons,
    // we show them and a second "Delete anyway" sends confirm=1.
    async function onConfirmDelete() {
        if (deleteWarnings.length) {
            try {
                await del.mutateAsync({ id: Number(id), confirm: true });
                navigate('/templates');
            } catch (error) {
                toastError(error instanceof ApiError ? error.message : 'Couldn’t delete the template.');
            }
            return;
        }
        try {
            await del.mutateAsync({ id: Number(id) });
            navigate('/templates');
        } catch (error) {
            if (error instanceof ApiError && error.code === 'template_delete_confirm') {
                const warnings = (error.body as { warnings?: DeleteWarning[] } | undefined)?.warnings ?? [];
                setDeleteWarnings(warnings);
            } else {
                setDeleteOpen(false);
                toastError(error instanceof ApiError ? error.message : 'Couldn’t delete the template.');
            }
        }
    }

    function addButton(type: ButtonType) {
        setButtons((current) => [...current, { type, text: '' }]);
    }
    function updateButton(index: number, part: Partial<TemplateButton>) {
        setButtons((current) => current.map((button, i) => (i === index ? { ...button, ...part } : button)));
    }
    function removeButton(index: number) {
        setButtons((current) => current.filter((_, i) => i !== index));
    }

    const previewActions = buttons.filter((button) => button.text.trim()).map((button) => ({ label: button.text, kind: button.type }));
    const buttonValueMap: Record<string, string> = {};
    buttons.forEach((button, index) => {
        if (button.value?.trim()) buttonValueMap[String(index)] = button.value.trim();
    });

    return (
        <s-page heading={template.name} inlineSize="large">
            <s-link slot="breadcrumb-actions" href="/app/templates">
                Templates
            </s-link>
            <s-button slot="secondary-actions" onClick={onSubmit} loading={submit.isPending || undefined}>
                Submit for review
            </s-button>
            {template.is_draft ? (
                <s-button slot="secondary-actions" onClick={onSaveDraft} loading={update.isPending || undefined}>
                    Save draft
                </s-button>
            ) : null}
            <s-button slot="secondary-actions" tone="critical" onClick={openDelete}>
                Delete
            </s-button>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
                <s-stack direction="block" gap="base">
                    <s-banner tone={banner.tone} heading={STATUS_META[status].label}>
                        <s-paragraph>{banner.body}</s-paragraph>
                    </s-banner>

                    {status === 'rejected' && template.rejection_reason ? (
                        <s-banner tone="critical" heading="Why Meta rejected this">
                            <s-paragraph>{template.rejection_reason}</s-paragraph>
                        </s-banner>
                    ) : null}

                    {status === 'approved' ? (
                        <s-banner tone="attention" heading="Editing resubmits this template">
                            <s-paragraph>
                                This template is approved. Saving or submitting any change sends it back to Meta for review —
                                it can’t be sent again until Meta re-approves it.
                            </s-paragraph>
                        </s-banner>
                    ) : null}

                    {needsExamples ? (
                        <s-banner tone="info">
                            <s-paragraph>Add an example value for each variable below, then submit for review.</s-paragraph>
                        </s-banner>
                    ) : null}

                    <s-section>
                        <s-stack direction="block" gap="base">
                            <div>
                                <TextInput
                                    label="Template name"
                                    value={name}
                                    onChange={setName}
                                    details="Lowercase letters, numbers and underscores. Customers never see it."
                                />
                                {errors.name ? <s-text color="critical">{errors.name}</s-text> : null}
                            </div>
                            <s-grid gridTemplateColumns={isMobile ? '1fr' : '1fr 1fr'} gap="base">
                                <Select label="Category" value={category} onChange={setCategory} options={CATEGORY_OPTIONS} />
                                <Select label="Language" value={language} onChange={setLanguage} options={LANGUAGE_OPTIONS} />
                            </s-grid>
                        </s-stack>
                    </s-section>

                    {template.header && template.header.format !== 'NONE' ? (
                        <s-section heading="Header">
                            <s-stack direction="block" gap="small-300">
                                {template.header.format === 'TEXT' ? (
                                    <s-text>{template.header.text}</s-text>
                                ) : (
                                    <s-text>{HEADER_FORMAT_LABEL[template.header.format] ?? template.header.format} header</s-text>
                                )}
                                <s-text color="subdued">
                                    Headers are managed in WhatsApp Manager — this template keeps its header when you save or resubmit here.
                                </s-text>
                            </s-stack>
                        </s-section>
                    ) : null}

                    <s-section heading="Message">
                        <s-stack direction="block" gap="small">
                            <div>
                                <textarea value={body} onChange={(event) => setBody(event.currentTarget.value)} maxLength={1024} style={textareaStyle} />
                                {errors.body ? (
                                    <s-text color="critical">{errors.body}</s-text>
                                ) : (
                                    <s-text color="subdued">{`*bold*  _italic_  ~strikethrough~ · ${body.length}/1024`}</s-text>
                                )}
                            </div>
                            <div>
                                <s-text color="subdued">Insert:</s-text>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                                    {INSERT_VARS.map((variable) => (
                                        <s-button key={variable.key} variant="tertiary" onClick={() => setBody((current) => `${current}{{${variable.key}}}`)}>
                                            {variable.label}
                                        </s-button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <TextInput label="Footer (optional)" value={footer} onChange={setFooter} placeholder="Reply STOP to unsubscribe" details={`${footer.length}/60`} />
                                {errors.footer ? <s-text color="critical">{errors.footer}</s-text> : null}
                            </div>
                        </s-stack>
                    </s-section>

                    {variables.length ? (
                        <div ref={exampleRef}>
                            <s-section heading="Example values">
                                <s-stack direction="block" gap="small">
                                    <s-text color="subdued">
                                        Meta reviews the template with these examples. Customers see their own details instead.
                                    </s-text>
                                    {variables.map((key) => (
                                        <s-stack key={key} direction="inline" gap="base" alignItems="center">
                                            <div style={{ width: 140, flex: '0 0 auto' }}>
                                                <s-text color="success">
                                                    <code>{`{{${key}}}`}</code>
                                                </s-text>
                                            </div>
                                            <div style={{ flex: 1 }}>
                                                <TextInput
                                                    label={`Example for ${key}`}
                                                    labelHidden
                                                    value={values[key] ?? sampleValueFor(key)}
                                                    onChange={(value) => setValues((current) => ({ ...current, [key]: value }))}
                                                />
                                            </div>
                                        </s-stack>
                                    ))}
                                    {errors.examples ? <s-text color="critical">{errors.examples}</s-text> : null}
                                </s-stack>
                            </s-section>
                        </div>
                    ) : null}

                    <s-section heading="Buttons">
                        <s-stack direction="block" gap="base">
                            {buttons.length === 0 ? (
                                <s-text color="subdued">{`No buttons yet. Add up to ${MAX_BUTTONS}.`}</s-text>
                            ) : (
                                buttons.map((button, index) => {
                                    const valueField = BUTTON_VALUE_FIELD[button.type];
                                    return (
                                        <Toolbar key={index} align="end">
                                            <div style={{ width: 150, flex: '0 0 auto' }}>
                                                <s-text color="subdued">{BUTTON_TYPE_LABEL[button.type]}</s-text>
                                            </div>
                                            <div style={{ flex: '1 1 160px', minWidth: 160 }}>
                                                <TextInput label="Button text" value={button.text} onChange={(value) => updateButton(index, { text: value })} />
                                            </div>
                                            {valueField ? (
                                                <div style={{ flex: '1 1 160px', minWidth: 160 }}>
                                                    <TextInput label={valueField.label} value={button.value ?? ''} onChange={(value) => updateButton(index, { value })} placeholder={valueField.placeholder} />
                                                </div>
                                            ) : null}
                                            <s-button variant="tertiary" tone="critical" onClick={() => removeButton(index)}>
                                                Remove
                                            </s-button>
                                        </Toolbar>
                                    );
                                })
                            )}
                            {errors.buttons ? <s-text color="critical">{errors.buttons}</s-text> : null}
                            {buttons.length < MAX_BUTTONS ? (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                    <s-button variant="tertiary" onClick={() => addButton('visit_website')}>+ Visit website</s-button>
                                    <s-button variant="tertiary" onClick={() => addButton('quick_reply')}>+ Quick reply</s-button>
                                    <s-button variant="tertiary" onClick={() => addButton('copy_code')}>+ Copy code</s-button>
                                    <s-button variant="tertiary" onClick={() => addButton('call')}>+ Call phone number</s-button>
                                </div>
                            ) : null}
                        </s-stack>
                    </s-section>
                </s-stack>

                <s-stack direction="block" gap="base">
                    <s-heading>Preview</s-heading>
                    <WhatsAppPhonePreview
                        businessName={PREVIEW_STORE_NAME}
                        subtitle="Business account"
                        verified
                        securityNotice
                        body={renderTemplateBody(body, effectiveValues)}
                        actions={previewActions}
                        footer={footer || undefined}
                        time="9:41"
                    />
                    <s-button onClick={() => setTestOpen(true)} disabled={!template.can_send || undefined}>
                        Send test
                    </s-button>
                    {!template.can_send ? <s-text color="subdued">Only approved templates can be sent.</s-text> : null}

                    <s-section heading="Tips for a fast approval">
                        <s-stack direction="block" gap="small-400">
                            <s-text>• Say who you are and why you’re messaging.</s-text>
                            <s-text>• Don’t start or end with a variable.</s-text>
                            <s-text>• Keep order updates free of promotions, or Meta moves them to Marketing.</s-text>
                            <s-text>• Give realistic example values.</s-text>
                        </s-stack>
                    </s-section>
                </s-stack>
            </div>

            <TestSendModal open={testOpen} templateId={id} body={effectiveValues} buttons={buttonValueMap} onClose={() => setTestOpen(false)} />
            <DeleteTemplateModal
                open={deleteOpen}
                name={template.name}
                warnings={deleteWarnings}
                deleting={del.isPending}
                onConfirm={onConfirmDelete}
                onClose={() => setDeleteOpen(false)}
            />
        </s-page>
    );
}
