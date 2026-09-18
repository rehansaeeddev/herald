import { useCallback, useEffect, useRef, useState } from 'react';

import { toastError } from '../lib/toast';

declare global {
    interface Window {
        FB?: any;
        fbAsyncInit?: () => void;
    }
}

type EmbeddedSignupButtonProps = {
    /** Meta app ID (public — from GET /whatsapp/connection signup.app_id). */
    appId: string;
    /** Facebook Login for Business config ID for Embedded Signup. */
    configId: string;
    /** Called with the data Meta returns so the page can exchange it immediately. */
    onResult: (result: { code?: string; phoneNumberId?: string; wabaId?: string; coexistence?: boolean }) => void;
    disabled?: boolean;
    /** "whatsapp_business_app_onboarding" launches the coexistence flow. */
    featureType?: 'whatsapp_business_app_onboarding';
    label?: string;
    /** s-button variant; defaults to "primary". */
    variant?: 'primary' | 'secondary' | 'tertiary';
};

const GRAPH_VERSION = 'v23.0';
const SDK_TIMEOUT_MS = 12_000;

/**
 * Loads + initialises the Facebook JS SDK exactly once, even with several
 * buttons on the page — every caller awaits the same promise. Rejects (so the
 * button can fail gracefully) if the script is blocked/offline or never inits;
 * a rejection clears the cached promise so a later click can retry.
 */
let sdkPromise: Promise<void> | null = null;

function loadFacebookSdk(appId: string): Promise<void> {
    if (typeof window === 'undefined') return Promise.resolve();
    if (window.FB) return Promise.resolve();
    if (sdkPromise) return sdkPromise;

    sdkPromise = new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Facebook SDK load timed out')), SDK_TIMEOUT_MS);
        window.fbAsyncInit = function () {
            clearTimeout(timeout);
            window.FB.init({ appId, autoLogAppEvents: true, xfbml: true, version: GRAPH_VERSION });
            resolve();
        };
        const id = 'facebook-jssdk';
        if (!document.getElementById(id)) {
            const js = document.createElement('script');
            js.id = id;
            js.src = 'https://connect.facebook.net/en_US/sdk.js';
            js.async = true;
            js.defer = true;
            js.onerror = () => {
                clearTimeout(timeout);
                reject(new Error('Facebook SDK blocked or offline'));
            };
            document.body.appendChild(js);
        }
    });

    sdkPromise.catch(() => {
        sdkPromise = null; // allow a retry after a failure
    });
    return sdkPromise;
}

/**
 * Meta's WhatsApp Embedded Signup — the one-button connect. Loads the FB SDK,
 * captures the WA_EMBEDDED_SIGNUP postMessage (phone_number_id + waba_id), and
 * calls FB.login for an authorization code. The page POSTs the code to
 * /whatsapp/connect/embedded immediately (it expires in ~30s).
 */
export function EmbeddedSignupButton({
    appId,
    configId,
    onResult,
    disabled,
    featureType,
    label,
    variant = 'primary',
}: EmbeddedSignupButtonProps) {
    const [sdkReady, setSdkReady] = useState(false);
    const [sdkFailed, setSdkFailed] = useState(false);
    const sessionData = useRef<{ phoneNumberId?: string; wabaId?: string; coexistence?: boolean }>({});

    // Capture phone_number_id + waba_id from the Embedded Signup postMessage.
    useEffect(() => {
        function onMessage(event: MessageEvent) {
            if (event.origin !== 'https://www.facebook.com' && event.origin !== 'https://web.facebook.com') {
                return;
            }
            try {
                const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
                if (data?.type === 'WA_EMBEDDED_SIGNUP') {
                    const ev = data.event as string | undefined;
                    if (ev === 'FINISH' || ev === 'FINISH_ONLY_WABA' || ev === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING') {
                        sessionData.current = {
                            phoneNumberId: data.data?.phone_number_id,
                            wabaId: data.data?.waba_id,
                            coexistence: ev === 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
                        };
                    } else if (ev === 'CANCEL') {
                        toastError('Connection cancelled.');
                    } else if (ev === 'ERROR') {
                        toastError(data.data?.error_message || 'Meta reported an error during signup.');
                    }
                }
            } catch {
                // Non-JSON postMessages from Facebook are expected; ignore.
            }
        }
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, []);

    // Lazy-load the shared SDK; each instance flips its own ready/failed state.
    useEffect(() => {
        if (!appId || !configId) return;
        let active = true;
        loadFacebookSdk(appId).then(
            () => active && setSdkReady(true),
            () => active && setSdkFailed(true),
        );
        return () => {
            active = false;
        };
    }, [appId, configId]);

    const launch = useCallback(() => {
        if (!window.FB) {
            toastError('The connect popup is still loading — try again in a moment.');
            return;
        }
        window.FB.login(
            (response: any) => {
                const code = response?.authResponse?.code;
                if (code) {
                    onResult({
                        code,
                        phoneNumberId: sessionData.current.phoneNumberId,
                        wabaId: sessionData.current.wabaId,
                        coexistence: sessionData.current.coexistence,
                    });
                    return;
                }
                const status = response?.status ?? 'unknown';
                if (status === 'not_authorized') {
                    toastError("You didn't grant Herald access — nothing was authorized.");
                } else {
                    toastError(`Popup closed before finishing (status: ${status}).`);
                }
            },
            {
                config_id: configId,
                response_type: 'code',
                override_default_response_type: true,
                extras: { setup: {}, featureType: featureType ?? '', sessionInfoVersion: '3' },
            },
        );
    }, [configId, featureType, onResult]);

    if (sdkFailed) {
        return (
            <s-text tone="critical">
                The connect popup couldn't load — check your connection, then reload the page.
            </s-text>
        );
    }

    return (
        <s-button variant={variant} disabled={disabled || !sdkReady} onClick={launch} loading={!sdkReady || undefined}>
            {sdkReady ? label ?? 'Connect WhatsApp Business Account' : 'Loading…'}
        </s-button>
    );
}
