/**
 * WhatsApp connection API — one definition of the /whatsapp/* shapes, mirroring
 * WhatsAppConnectionController (backend). Used by the Connection page, the
 * dashboard test-message modal, and the shared useConnectionStatus hook.
 */
import { api } from '../api';

export interface Connection {
    status: string;
    phone_number_id: string | null;
    waba_id: string | null;
    phone_number: string | null;
    has_token?: boolean;
}

export interface ConnectionResponse {
    connection: Connection | null;
    signup: { app_id: string | null; config_id: string | null };
}

/** GET /whatsapp/connection — the current connection + embedded-signup config. */
export function getConnection(): Promise<ConnectionResponse> {
    return api.get<ConnectionResponse>('/whatsapp/connection');
}

/** DELETE /whatsapp/connection — disconnect WhatsApp. */
export function disconnectWhatsApp(): Promise<void> {
    return api.del('/whatsapp/connection');
}

/** POST /whatsapp/test-message — send a one-off test to a number. */
export function sendTestMessage(vars: { to: string; client_message_id: string }): Promise<void> {
    return api.post('/whatsapp/test-message', vars).then(() => undefined);
}

/** POST /whatsapp/connect/embedded — finish the Meta embedded-signup exchange. */
export function connectEmbedded(vars: { code: string; phone_number_id?: string; waba_id?: string; coexistence?: boolean }): Promise<void> {
    return api.post('/whatsapp/connect/embedded', vars).then(() => undefined);
}
