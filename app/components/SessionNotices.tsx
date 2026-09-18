/**
 * Shell-level session banners, driven by reauth.ts:
 *  - a reconnect banner when the connection needs re-authorising (code-keyed),
 *  - a one-time reload when the session token is lost.
 */
import { useEffect } from 'react';
import { Link } from 'react-router';
import { markReloadAttempted, reloadAlreadyAttempted, useSessionState } from '../lib/reauth';

export function SessionNotices() {
    const { reauthNeeded, sessionLost } = useSessionState();

    useEffect(() => {
        if (!sessionLost) {
            return;
        }
        // Reload once so App Bridge can re-establish the session; guarded so a
        // genuinely broken session doesn't loop. The guard clears on the next
        // successful response (reauth.ts), so a later loss reloads again.
        if (!reloadAlreadyAttempted()) {
            markReloadAttempted();
            window.location.reload();
        }
    }, [sessionLost]);

    if (!reauthNeeded && !sessionLost) {
        return null;
    }

    return (
        <>
            {reauthNeeded && (
                <s-banner tone="warning" heading="Reconnect required">
                    <s-paragraph>
                        Your WhatsApp connection needs to be re-authorised.{' '}
                        <Link to="/connection">Open Connection</Link> to reconnect.
                    </s-paragraph>
                </s-banner>
            )}
            {sessionLost && reloadAlreadyAttempted() && (
                <s-banner tone="critical" heading="Session expired">
                    <s-paragraph>
                        Your session expired.{' '}
                        <s-button onClick={() => window.location.reload()}>Reload</s-button>
                    </s-paragraph>
                </s-banner>
            )}
        </>
    );
}
