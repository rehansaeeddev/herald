import { Button } from "@shopify/polaris";
import { useCallback, useEffect, useRef, useState } from "react";

import { useAppToast } from "../hooks/useAppToast";

declare global {
  interface Window {
    FB?: any;
    fbAsyncInit?: () => void;
  }
}

type EmbeddedSignupButtonProps = {
  /** Meta app ID (from Meta app → Settings → Basic). */
  appId: string;
  /** Facebook Login for Business config ID for Embedded Signup. */
  configId: string;
  /** Called with the data Meta returns so the page can persist / exchange it. */
  onResult: (result: {
    code?: string;
    phoneNumberId?: string;
    wabaId?: string;
    coexistence?: boolean;
  }) => void;
  disabled?: boolean;
  /**
   * Set to "whatsapp_business_app_onboarding" to launch the coexistence flow —
   * the merchant connects a number that's already on the WhatsApp Business app
   * (the app keeps working). Omit for the standard Cloud API onboarding.
   */
  featureType?: "whatsapp_business_app_onboarding";
  /** Overrides the button label (e.g. for the coexistence variant). */
  label?: string;
  /** Polaris button variant; defaults to "primary". */
  variant?: "primary" | "secondary" | "tertiary" | "plain";
};

const GRAPH_VERSION = "v23.0";

/**
 * Loads + initialises the Facebook JS SDK exactly once, even when several
 * EmbeddedSignupButtons are on the page. Every caller awaits the same promise,
 * so no instance can clobber another's fbAsyncInit callback (which is what left
 * a second button stuck on "Loading…").
 */
let sdkPromise: Promise<void> | null = null;

function loadFacebookSdk(appId: string): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.FB) return Promise.resolve();
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise<void>((resolve) => {
    window.fbAsyncInit = function () {
      window.FB.init({
        appId,
        autoLogAppEvents: true,
        xfbml: true,
        version: GRAPH_VERSION,
      });
      resolve();
    };
    const id = "facebook-jssdk";
    if (!document.getElementById(id)) {
      const js = document.createElement("script");
      js.id = id;
      js.src = "https://connect.facebook.net/en_US/sdk.js";
      js.async = true;
      js.defer = true;
      document.body.appendChild(js);
    }
  });
  return sdkPromise;
}

/**
 * Launches Meta's WhatsApp Embedded Signup popup — the "one button" connect
 * flow. Loads the Facebook JS SDK, listens for the WA_EMBEDDED_SIGNUP
 * postMessage (which carries phone_number_id + waba_id), and calls FB.login
 * to get an authorization code. The page passes both to the backend, which
 * exchanges the code for a permanent token.
 *
 * Requires the Meta app to be a Tech Provider with an Embedded Signup config.
 * Without a configId this stays disabled and points the merchant at the manual
 * fallback.
 */
export function EmbeddedSignupButton({
  appId,
  configId,
  onResult,
  disabled,
  featureType,
  label,
  variant = "primary",
}: EmbeddedSignupButtonProps) {
  const toast = useAppToast();
  const [sdkReady, setSdkReady] = useState(false);
  const sessionData = useRef<{
    phoneNumberId?: string;
    wabaId?: string;
    coexistence?: boolean;
  }>({});

  // Capture phone_number_id + waba_id from the Embedded Signup postMessage.
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (
        event.origin !== "https://www.facebook.com" &&
        event.origin !== "https://web.facebook.com"
      ) {
        return;
      }
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.type === "WA_EMBEDDED_SIGNUP") {
          const ev = data.event as string | undefined;
          // FINISH: standard Cloud API onboarding (new/selected number).
          // FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING: coexistence — the number is
          //   already on the Business app, so only a waba_id comes back.
          // FINISH_ONLY_WABA: WABA created without a phone number yet.
          if (
            ev === "FINISH" ||
            ev === "FINISH_ONLY_WABA" ||
            ev === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"
          ) {
            sessionData.current = {
              phoneNumberId: data.data?.phone_number_id,
              wabaId: data.data?.waba_id,
              coexistence: ev === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
            };
          } else if (ev === "CANCEL") {
            toast.error("Connection cancelled.");
          } else if (ev === "ERROR") {
            toast.error(data.data?.error_message || "Meta reported an error during signup.");
          }
        }
      } catch {
        // Non-JSON postMessages from Facebook are expected; ignore.
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [toast]);

  // Wait for the shared SDK loader; every instance flips its own ready state.
  useEffect(() => {
    if (!appId || !configId) return;
    let active = true;
    loadFacebookSdk(appId).then(() => {
      if (active) setSdkReady(true);
    });
    return () => {
      active = false;
    };
  }, [appId, configId]);

  const launch = useCallback(() => {
    if (!window.FB) {
      toast.error("Facebook SDK still loading — try again in a moment.");
      return;
    }
    window.FB.login(
      (response: any) => {
        // Surface the real response so we can diagnose exactly what Meta sent.
        // eslint-disable-next-line no-console
        console.log("[EmbeddedSignup] FB.login response:", response);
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
        const status = response?.status ?? "unknown";
        if (status === "connected") {
          // Connected but no code — usually a token/config-response mismatch.
          toast.error("Connected, but Meta returned a token instead of a code. Check the config's response type.");
        } else if (status === "not_authorized") {
          toast.error("You didn't grant Herald access — nothing was authorized.");
        } else {
          toast.error(`Popup closed before finishing (status: ${status}).`);
        }
      },
      {
        config_id: configId,
        response_type: "code",
        override_default_response_type: true,
        // featureType "whatsapp_business_app_onboarding" switches the popup into
        // the coexistence flow (connect a number already on the Business app).
        extras: {
          setup: {},
          featureType: featureType ?? "",
          sessionInfoVersion: "3",
        },
      },
    );
  }, [configId, featureType, onResult, toast]);

  const notConfigured = !appId || !configId;

  const defaultLabel =
    featureType === "whatsapp_business_app_onboarding"
      ? "Connect a WhatsApp Business app number"
      : "Connect WhatsApp Business Account";

  return (
    <Button
      variant={variant}
      onClick={launch}
      disabled={disabled || notConfigured || !sdkReady}
    >
      {notConfigured
        ? "Connect WhatsApp (setup pending)"
        : sdkReady
          ? label ?? defaultLabel
          : "Loading…"}
    </Button>
  );
}
