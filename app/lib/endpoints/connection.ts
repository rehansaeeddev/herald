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
    /** An errors.php code (e.g. "connection.pin_incorrect"); for branching, not display. */
    status_reason?: string | null;
    /** The ready-to-show merchant message for the current status. */
    status_message?: string | null;
}

export interface ConnectionResponse {
    connection: Connection | null;
    signup: { app_id: string | null; config_id: string | null };
}

/** The connect endpoints return the connection alone (no signup config). */
export interface ConnectResult {
    connection: Connection;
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

/**
 * POST /whatsapp/connect/embedded — finish the Meta embedded-signup exchange.
 * Returns the connection: a 200 can still carry a non-connected status (e.g.
 * pin_incorrect) that onboarding couldn't finish, so the caller must inspect it.
 */
export function connectEmbedded(vars: { code: string; phone_number_id?: string; waba_id?: string; coexistence?: boolean }): Promise<ConnectResult> {
    return api.post<ConnectResult>('/whatsapp/connect/embedded', vars);
}

/** POST /whatsapp/connect/pin — retry registration with the number's two-step PIN. */
export function registerPin(pin: string): Promise<ConnectResult> {
    return api.post<ConnectResult>('/whatsapp/connect/pin', { pin });
}

/** POST /whatsapp/connect/retry — re-run onboarding for a pending connection. */
export function retryConnection(): Promise<ConnectResult> {
    return api.post<ConnectResult>('/whatsapp/connect/retry');
}
