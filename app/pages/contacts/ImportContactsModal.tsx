import { useRef, useState } from 'react';

import { ApiError } from '../../lib/api';
import { toastError } from '../../lib/toast';
import { Modal } from '../../components/Modal';
import { useImportContacts, useImportStatus } from './api';
import { importReason } from './format';

const DONE = new Set(['completed', 'failed']);

/**
 * CSV import. Uploads the file (multipart → queued job), then polls the import
 * for progress and the per-row skip report. The active import id is persisted by
 * the page (localStorage), so this shows the live status even after a reload.
 */
export function ImportContactsModal({
    open,
    importId,
    onStarted,
    onDismiss,
    onClose,
}: {
    open: boolean;
    importId: number | null;
    onStarted: (id: number) => void;
    onDismiss: () => void;
    onClose: () => void;
}) {
    const fileRef = useRef<HTMLInputElement>(null);
    const [confirmConsent, setConfirmConsent] = useState(false);
    const start = useImportContacts();
    const status = useImportStatus(open ? importId : null);
    const report = status.data?.import;

    async function submit() {
        const file = fileRef.current?.files?.[0];
        if (!file) {
            toastError('Choose a CSV file first.');
            return;
        }
        const form = new FormData();
        form.append('file', file);
        if (confirmConsent) form.append('confirm_consent', '1');
        try {
            const result = await start.mutateAsync(form);
            onStarted(result.import.id);
        } catch (error) {
            toastError(error instanceof ApiError ? error.message : 'Couldn’t start the import.');
        }
    }

    const running = report ? !DONE.has(report.status) : importId !== null;

    return (
        <Modal open={open} onClose={onClose} heading="Import contacts" width={600}>
            {importId === null ? (
                <s-stack direction="block" gap="base">
                    <s-paragraph color="subdued">
                        Upload a CSV with a phone column (name, email and tags are optional). Imported contacts stay
                        “no consent” unless you confirm they opted in below.
                    </s-paragraph>
                    <input ref={fileRef} type="file" accept=".csv,text/csv,text/plain" />
                    <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', cursor: 'pointer' }}>
                        <input type="checkbox" checked={confirmConsent} onChange={(event) => setConfirmConsent(event.currentTarget.checked)} style={{ marginTop: 3 }} />
                        <s-text>These contacts opted in to receive WhatsApp marketing from this store.</s-text>
                    </label>
                    <div>
                        <s-button variant="primary" onClick={submit} loading={start.isPending || undefined}>
                            Import
                        </s-button>
                    </div>
                </s-stack>
            ) : (
                <s-stack direction="block" gap="base">
                    {!report ? (
                        <s-spinner accessibilitylabel="Loading import" />
                    ) : (
                        <>
                            <s-stack direction="inline" gap="small-200" alignItems="center">
                                {running ? <s-spinner accessibilitylabel="Importing" /> : null}
                                <s-text fontWeight="bold">
                                    {report.status === 'completed'
                                        ? 'Import complete'
                                        : report.status === 'failed'
                                          ? 'Import failed'
                                          : `Importing ${report.filename}…`}
                                </s-text>
                            </s-stack>

                            {report.error ? <s-banner tone="critical"><s-paragraph>{report.error}</s-paragraph></s-banner> : null}

                            {report.total_rows ? (
                                <s-text color="subdued">
                                    {report.processed_rows ?? 0} of {report.total_rows} rows · {report.added ?? 0} added ·{' '}
                                    {report.updated ?? 0} updated · {report.subscribed ?? 0} subscribed · {report.skipped ?? 0} skipped
                                </s-text>
                            ) : null}

                            {report.report.length ? (
                                <s-box border="base" borderRadius="base" padding="base">
                                    <s-stack direction="block" gap="small-300">
                                        <s-text fontWeight="bold">Skipped rows</s-text>
                                        {report.report.slice(0, 50).map((row, index) => (
                                            <s-text key={index} color="subdued">
                                                Row {row.row}: {row.value} — {importReason(row.reason)}
                                            </s-text>
                                        ))}
                                        {report.report.length > 50 ? (
                                            <s-text color="subdued">…and {report.report.length - 50} more.</s-text>
                                        ) : null}
                                    </s-stack>
                                </s-box>
                            ) : null}

                            {DONE.has(report.status) ? (
                                <div>
                                    <s-button variant="primary" onClick={onDismiss}>
                                        Done
                                    </s-button>
                                </div>
                            ) : (
                                <s-text color="subdued">You can close this — the import keeps running, and it’ll be here when you come back.</s-text>
                            )}
                        </>
                    )}
                </s-stack>
            )}
        </Modal>
    );
}
