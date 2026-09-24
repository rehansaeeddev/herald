import type { DetailedHTMLProps, HTMLAttributes } from 'react';

/**
 * JSX typings for the Shopify web components rendered as custom elements —
 * Polaris (<s-*>) and App Bridge (<ui-*>), both loaded from Shopify's CDN by the
 * backend's embedded shell. The CDN ships no types, so these are permissive: an
 * index signature accepts any attribute/property (camelCase props are set on the
 * element by React 19), with the common ones named for editor hints.
 */
type CustomElement<T = Record<string, unknown>> = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> &
    T & {
        // Web-component attributes/properties are open-ended; don't fight them.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        [attr: string]: any;
    };

declare module 'react' {
    namespace JSX {
        interface IntrinsicElements {
            's-page': CustomElement<{ heading?: string; inlineSize?: string }>;
            's-section': CustomElement<{ heading?: string; padding?: string }>;
            's-paragraph': CustomElement<{ color?: string; tone?: string }>;
            's-text': CustomElement<{ type?: string; color?: string; tone?: string }>;
            's-heading': CustomElement;
            's-banner': CustomElement<{ tone?: string; heading?: string; dismissible?: boolean }>;
            's-button': CustomElement<{
                variant?: string;
                tone?: string;
                href?: string;
                disabled?: boolean;
                loading?: boolean;
                command?: string;
                commandFor?: string;
                interestFor?: string;
                accessibilityLabel?: string;
            }>;
            's-link': CustomElement<{ href?: string; tone?: string }>;
            's-badge': CustomElement<{ tone?: string; icon?: string; color?: string }>;
            's-box': CustomElement<{ padding?: string; border?: string; borderRadius?: string; background?: string }>;
            's-stack': CustomElement<{
                direction?: string;
                gap?: string;
                justifyContent?: string;
                alignItems?: string;
            }>;
            's-grid': CustomElement<{ gridTemplateColumns?: string; gap?: string }>;
            's-divider': CustomElement<{ direction?: string }>;
            's-icon': CustomElement<{ type?: string; tone?: string; color?: string; size?: string }>;
            's-tooltip': CustomElement<{ id?: string }>;
            's-spinner': CustomElement;
            's-text-field': CustomElement<{
                label?: string;
                placeholder?: string;
                value?: string;
                labelAccessibilityVisibility?: string;
            }>;
            's-modal': CustomElement<{ heading?: string; padding?: string; size?: string }>;
            'ui-nav-menu': CustomElement;
            'ui-title-bar': CustomElement<{ title?: string }>;
        }
    }
}

declare global {
    interface Window {
        // App Bridge (CDN) attaches this. `idToken()` returns the current session
        // token; used by the dev-only nav-stall diagnostic to record whether the
        // token request resolves during a stall.
        shopify?: { idToken?: () => Promise<string> } & Record<string, unknown>;
    }

    /**
     * Compile-time flag (vite `define`): true in dev builds (`dev:serve` runs
     * `--mode development`), false in `npm run build` so the diagnostic is
     * dead-stripped from production.
     */
    const __HERALD_DIAG__: boolean;
}

export {};
