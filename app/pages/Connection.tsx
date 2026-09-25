import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError, newIdempotencyKey } from '../lib/api';
import { connectEmbedded, disconnectWhatsApp, getConnection, registerPin, retryConnection, sendTestMessage } from '../lib/endpoints/connection';
import { clearReauth } from '../lib/reauth';
import { toastError, toastSuccess } from '../lib/toast';
import { ConnectionStatusBadge } from '../components/ConnectionStatusBadge';
import { EmbeddedSignupButton } from '../components/EmbeddedSignupButton';
import { useIsMobile } from '../lib/responsive';

interface SignupResult {
    code?: string;
    phoneNumberId?: string;
    wabaId?: string;
    coexistence?: boolean;
}

const CONNECTION_KEY = ['connection'] as const;

export default function ConnectionPage() {
    const queryClient = useQueryClient();
    // s-text-field exposes a `value` property; read it uncontrolled on send.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const toFieldRef = useRef<any>(null);

    const { data, isLoading, isError, error } = useQuery({
        queryKey: CONNECTION_KEY,
        queryFn: () => getConnection(),
    });

    const invalidate = () => queryClient.invalidateQueries({ queryKey: CONNECTION_KEY });

    const disconnect = useMutation({
        mutationFn: () => disconnectWhatsApp(),
        onSuccess: () => {
            invalidate();
            toastSuccess('Disconnected. You can connect a different number now.');
        },
        onError: (e) => toastError(e instanceof ApiError ? e.message : 'Could not disconnect.'),
    });

    const testMessage = useMutation({
        mutationFn: (vars: { to: string; client_message_id: string }) => sendTestMessage(vars),
        onSuccess: (_result, vars) => toastSuccess(`Test message sent to ${vars.to}.`),
        onError: (e) => toastError(e instanceof ApiError ? e.message : 'Send failed.'),
    });

    // A 200 here does NOT mean connected — onboarding can land pin_incorrect or a
    // registration failure. Branch on the returned status, never on the HTTP code.
    const exchange = useMutation({
        mutationFn: (vars: { code: string; phone_number_id?: string; waba_id?: string; coexistence?: boolean }) =>
            connectEmbedded(vars),
        onSuccess: (result) => {
            clearReauth();
            invalidate();
            if (result.connection.status === 'connected') {
                toastSuccess('Connected. WhatsApp is ready to send.');
            }
            // Otherwise the issue panel renders the reason — no false success toast.
        },
        onError: (e) => toastError(e instanceof ApiError ? e.message : 'Connection failed.'),
    });

    const submitPin = useMutation({
        mutationFn: (pin: string) => registerPin(pin),
        onSuccess: (result) => {
            invalidate();
            if (result.connection.status === 'connected') {
                toastSuccess('Connected. WhatsApp is ready to send.');
            } else {
                toastError(result.connection.status_message ?? "That PIN didn't work. Check it and try again.");
            }
        },
        onError: (e) => toastError(e instanceof ApiError ? e.message : 'Could not set up the number.'),
    });

    const retry = useMutation({
        mutationFn: () => retryConnection(),
        onSuccess: (result) => {
            invalidate();
            if (result.connection.status === 'connected') {
                toastSuccess('Connected. WhatsApp is ready to send.');
            } else {
                toastError(result.connection.status_message ?? "Setup didn't finish. Please try again.");
            }
        },
        onError: (e) => toastError(e instanceof ApiError ? e.message : 'Could not finish setup.'),
    });

    const connection = data?.connection ?? null;
    const signup = data?.signup;
    const status = connection?.status;
    const connected = status === 'connected';
    const needsPin = status === 'pin_incorrect';
    // Onboarding started but didn't finish: a wrong PIN, or a generic failure that
    // carries a merchant message. Either way, show the reason and a way forward.
    const onboardingFailed = needsPin || (status === 'pending' && Boolean(connection?.status_message));
    const finishing = exchange.isPending;
    const canConnect = Boolean(signup?.app_id && signup?.config_id);
    const phone = connection?.phone_number ?? connection?.phone_number_id ?? '';

    function sendTest() {
        const to = (toFieldRef.current?.value ?? '').trim();
        if (!to) {
            toastError('Enter a recipient WhatsApp number first.');
            return;
        }
        // One key per click; the button is disabled while sending, so a
        // double-click can't send twice, and a transport retry reuses this key.
        testMessage.mutate({ to, client_message_id: newIdempotencyKey() });
    }

    function handleSignupResult(result: SignupResult) {
        // No success toast here — onboarding may still fail. The "Finishing setup"
        // state below shows progress, and the result decides what to say next.
        // Exchange the short-lived code immediately (it expires in ~30s).
        exchange.mutate({
            code: result.code ?? '',
            phone_number_id: result.phoneNumberId,
            waba_id: result.wabaId,
            coexistence: result.coexistence,
        });
    }

    return (
        <s-page heading="Connection">
            <s-link slot="breadcrumb-actions" href="/">
                Dashboard
            </s-link>

            {/* s-page has no subtitle slot — render it as a subdued paragraph. */}
            <s-paragraph color="subdued">
                Link your WhatsApp Business Account so Herald can send and receive messages.
            </s-paragraph>

            <s-section>
                <s-stack direction="block" gap="base">
                    {/* Card header: heading + info tooltip, status badge on the right. */}
                    <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                        <s-stack direction="inline" alignItems="center" gap="small-300">
                            <s-heading>WhatsApp Business Account</s-heading>
                            <s-button
                                variant="tertiary"
                                interestFor="wa-connect-info"
                                accessibilityLabel="What happens when you connect"
                            >
                                <s-icon type="info" />
                            </s-button>
                            <s-tooltip id="wa-connect-info">
                                Meta opens a secure popup — you stay signed in to Facebook. Pick your business and
                                WhatsApp number (or create one), and Herald receives the credentials and sets up the
                                webhook automatically. You're then ready to send order confirmations, shipping
                                updates, and replies — the same one-click flow the big WhatsApp apps use.
                            </s-tooltip>
                        </s-stack>
                        <ConnectionStatusBadge connected={connected} />
                    </s-stack>

                    {isLoading ? (
                        <s-spinner accessibilitylabel="Loading connection" />
                    ) : isError ? (
                        <s-banner tone="critical" heading="Couldn't load the connection">
                            <s-paragraph>{error instanceof ApiError ? error.message : 'Please reload the page.'}</s-paragraph>
                        </s-banner>
                    ) : finishing ? (
                        <s-stack direction="inline" gap="small" alignItems="center">
                            <s-spinner accessibilitylabel="Finishing setup" />
                            <s-text color="subdued">Finishing setup with Meta…</s-text>
                        </s-stack>
                    ) : connected ? (
                        <ConnectedState
                            phone={phone}
                            wabaId={connection?.waba_id ?? ''}
                            toFieldRef={toFieldRef}
                            onSendTest={sendTest}
                            sending={testMessage.isPending}
                            onDisconnect={() => disconnect.mutate()}
                        />
                    ) : onboardingFailed ? (
                        <OnboardingIssue
                            message={connection?.status_message ?? "Setup didn't finish."}
                            needsPin={needsPin}
                            onSubmitPin={(pin) => submitPin.mutate(pin)}
                            submittingPin={submitPin.isPending}
                            onRetry={() => retry.mutate()}
                            retrying={retry.isPending}
                            onStartOver={() => disconnect.mutate()}
                            startingOver={disconnect.isPending}
                        />
                    ) : canConnect ? (
                        <ConnectOptions
                            appId={signup!.app_id!}
                            configId={signup!.config_id!}
                            onResult={handleSignupResult}
                        />
                    ) : (
                        <ConnectUnavailable signup={signup} />
                    )}
                </s-stack>
            </s-section>
        </s-page>
    );
}

function ConnectedState({
    phone,
    wabaId,
    toFieldRef,
    onSendTest,
    sending,
    onDisconnect,
}: {
    phone: string;
    wabaId: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    toFieldRef: React.Ref<any>;
    onSendTest: () => void;
    sending: boolean;
    onDisconnect: () => void;
}) {
    return (
        <s-stack direction="block" gap="base">
            <s-banner tone="success">You're connected and ready to send messages.</s-banner>

            <s-box border="base" borderRadius="base" padding="base">
                <s-stack direction="block" gap="small">
                    <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                        <s-text color="subdued">Phone number ID</s-text>
                        <s-text>{phone}</s-text>
                    </s-stack>
                    {wabaId ? (
                        <>
                            <s-divider />
                            <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                                <s-text color="subdued">WhatsApp Business Account ID</s-text>
                                <s-text>{wabaId}</s-text>
                            </s-stack>
                        </>
                    ) : null}
                </s-stack>
            </s-box>

            <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
                <s-button variant="primary" href="/app/inbox">
                    Open inbox
                </s-button>
                <s-button variant="tertiary" tone="critical" command="show" commandFor="disconnect-modal">
                    Disconnect
                </s-button>
            </s-stack>

            <s-divider />

            <s-stack direction="block" gap="small">
                <s-heading>Send a test message</s-heading>
                <s-paragraph color="subdued">
                    Fires the pre-approved hello_world template to confirm sending works end to end. On a test
                    number, the recipient must be one of the numbers you verified in Meta.
                </s-paragraph>
                <s-stack direction="inline" gap="small" alignItems="end">
                    <s-text-field
                        ref={toFieldRef}
                        label="Recipient WhatsApp number"
                        labelAccessibilityVisibility="exclusive"
                        placeholder="e.g. 923001234567 (country code, no +)"
                    />
                    <s-button variant="primary" onClick={onSendTest} loading={sending || undefined}>
                        Send test
                    </s-button>
                </s-stack>
            </s-stack>

            <s-modal id="disconnect-modal" heading="Disconnect WhatsApp?">
                <s-paragraph>
                    Herald will stop sending and receiving messages for this store until you reconnect. Your
                    WhatsApp number itself isn't affected — you can connect it again (or a different number)
                    anytime.
                </s-paragraph>
                <s-button slot="secondaryActions" command="hide" commandFor="disconnect-modal">
                    Cancel
                </s-button>
                <s-button
                    slot="primaryAction"
                    tone="critical"
                    command="hide"
                    commandFor="disconnect-modal"
                    onClick={onDisconnect}
                >
                    Disconnect
                </s-button>
            </s-modal>
        </s-stack>
    );
}

function OnboardingIssue({
    message,
    needsPin,
    onSubmitPin,
    submittingPin,
    onRetry,
    retrying,
    onStartOver,
    startingOver,
}: {
    message: string;
    needsPin: boolean;
    onSubmitPin: (pin: string) => void;
    submittingPin: boolean;
    onRetry: () => void;
    retrying: boolean;
    onStartOver: () => void;
    startingOver: boolean;
}) {
    // Uncontrolled read on submit (s-text-field exposes `value`), matching the
    // test-number field above.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const pinRef = useRef<any>(null);

    function submit() {
        const pin = (pinRef.current?.value ?? '').trim();
        // Blank PIN means "I turned two-step verification off" — a plain retry then
        // re-registers with our stored PIN, which now sets cleanly.
        if (pin === '') {
            onRetry();
            return;
        }
        if (!/^\d{6}$/.test(pin)) {
            toastError('Enter the 6-digit PIN, or leave it blank if you turned two-step verification off.');
            return;
        }
        onSubmitPin(pin);
    }

    return (
        <s-stack direction="block" gap="base">
            <s-banner tone="warning" heading="Setup didn't finish">
                <s-paragraph>{message}</s-paragraph>
            </s-banner>

            {needsPin ? (
                <s-box border="base" borderRadius="base" padding="base">
                    <s-stack direction="block" gap="small">
                        <s-text-field
                            ref={pinRef}
                            label="Two-step verification PIN"
                            inputMode="numeric"
                            maxLength={6}
                            placeholder="6-digit PIN"
                            details="Enter the two-step verification PIN set on this number in WhatsApp Manager."
                        />
                        <s-stack direction="inline" gap="small">
                            <s-button variant="primary" onClick={submit} loading={submittingPin || retrying || undefined}>
                                Retry
                            </s-button>
                        </s-stack>
                        <s-paragraph color="subdued">
                            Don't know the PIN? Turn off two-step verification in WhatsApp Manager, then click Retry
                            (leave the PIN blank).
                        </s-paragraph>
                    </s-stack>
                </s-box>
            ) : (
                <s-stack direction="inline" gap="small">
                    <s-button variant="primary" onClick={onRetry} loading={retrying || undefined}>
                        Retry
                    </s-button>
                </s-stack>
            )}

            <s-button variant="tertiary" onClick={onStartOver} loading={startingOver || undefined}>
                Use a different number
            </s-button>
        </s-stack>
    );
}

function ConnectOptions({
    appId,
    configId,
    onResult,
}: {
    appId: string;
    configId: string;
    onResult: (result: SignupResult) => void;
}) {
    const isMobile = useIsMobile();
    return (
        <s-stack direction="block" gap="base">
            <s-paragraph color="subdued">
                Choose how to connect. Both use Meta's secure popup — no developer console and no tokens to copy.
            </s-paragraph>

            <s-grid gridTemplateColumns={isMobile ? '1fr' : '1fr 1fr'} gap="base">
                <s-box border="base" borderRadius="base" padding="base">
                    <s-stack direction="block" gap="small" alignItems="start">
                        <s-badge>Most common</s-badge>
                        <s-heading>Connect a new number</s-heading>
                        <s-paragraph color="subdued">
                            Meta walks you through picking or creating a WhatsApp number. Best if you don't
                            already use WhatsApp for this business.
                        </s-paragraph>
                        <EmbeddedSignupButton
                            appId={appId}
                            configId={configId}
                            onResult={onResult}
                            label="Connect a new number"
                        />
                    </s-stack>
                </s-box>

                <s-box border="base" borderRadius="base" padding="base">
                    <s-stack direction="block" gap="small" alignItems="start">
                        <s-badge>Keep your app</s-badge>
                        <s-heading>Use your Business app number</s-heading>
                        <s-paragraph color="subdued">
                            Connect the number you already use in the WhatsApp Business app — it keeps working
                            there while Herald sends and receives through the API (coexistence). No new SIM, chats
                            stay put.
                        </s-paragraph>
                        <EmbeddedSignupButton
                            appId={appId}
                            configId={configId}
                            onResult={onResult}
                            featureType="whatsapp_business_app_onboarding"
                            variant="secondary"
                            label="Connect Business app number"
                        />
                        <s-paragraph color="subdued">
                            Requires the Business app v2.24.17+. Companion devices sign out during setup; 24 hours
                            to sync chat history.
                        </s-paragraph>
                    </s-stack>
                </s-box>
            </s-grid>
        </s-stack>
    );
}

function ConnectUnavailable({ signup }: { signup?: { app_id: string | null; config_id: string | null } }) {
    // Merchant sees a plain message; the real reason goes to the console.
    const missing = [!signup?.app_id && 'app_id', !signup?.config_id && 'config_id'].filter(Boolean).join(' + ');
    // eslint-disable-next-line no-console
    console.warn(`Embedded Signup unavailable: ${missing || 'config'} not set on the server.`);

    return (
        <s-banner tone="warning">
            <s-paragraph>Connecting isn't available right now. Contact support.</s-paragraph>
        </s-banner>
    );
}
