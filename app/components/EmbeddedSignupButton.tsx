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
  }) => void;
  disabled?: boolean;
};

const GRAPH_VERSION = "v23.0";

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
}: EmbeddedSignupButtonProps) {
  const toast = useAppToast();
  const [sdkReady, setSdkReady] = useState(false);
  const sessionData = useRef<{ phoneNumberId?: string; wabaId?: string }>({});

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
          if (data.event === "FINISH") {
            sessionData.current = {
              phoneNumberId: data.data?.phone_number_id,
              wabaId: data.data?.waba_id,
            };
          } else if (data.event === "CANCEL") {
            toast.error("Connection cancelled.");
          }
        }
      } catch {
        // Non-JSON postMessages from Facebook are expected; ignore.
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [toast]);

  // Load the Facebook JS SDK once.
  useEffect(() => {
    if (!appId || !configId) return;
    if (window.FB) {
      setSdkReady(true);
      return;
    }
    window.fbAsyncInit = function () {
      window.FB.init({
        appId,
        autoLogAppEvents: true,
        xfbml: true,
        version: GRAPH_VERSION,
      });
      setSdkReady(true);
    };
    const id = "facebook-jssdk";
    if (document.getElementById(id)) return;
    const js = document.createElement("script");
    js.id = id;
    js.src = "https://connect.facebook.net/en_US/sdk.js";
    js.async = true;
    js.defer = true;
    document.body.appendChild(js);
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
        extras: { setup: {}, featureType: "", sessionInfoVersion: "3" },
      },
    );
  }, [configId, onResult, toast]);

  const notConfigured = !appId || !configId;

  return (
    <Button
      variant="primary"
      onClick={launch}
      disabled={disabled || notConfigured || !sdkReady}
    >
      {notConfigured
        ? "Connect WhatsApp (setup pending)"
        : sdkReady
          ? "Connect WhatsApp Business Account"
          : "Loading…"}
    </Button>
  );
}
