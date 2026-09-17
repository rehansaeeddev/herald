import type { DetailedHTMLProps, HTMLAttributes } from 'react';

/**
 * JSX typings for the Shopify web components rendered as custom elements —
 * Polaris (<s-*>) and App Bridge (<ui-*>), both loaded from Shopify's CDN by the
 * backend's embedded shell. Typed loosely (the CDN ships no types); tightened for
 * the attributes we lean on.
 */
type CustomElement<T = Record<string, unknown>> = DetailedHTMLProps<
    HTMLAttributes<HTMLElement>,
    HTMLElement
> &
    T;

declare module 'react' {
    namespace JSX {
        interface IntrinsicElements {
            's-page': CustomElement<{ heading?: string }>;
            's-section': CustomElement<{ heading?: string }>;
            's-paragraph': CustomElement;
            's-text': CustomElement;
            's-banner': CustomElement<{ tone?: string; heading?: string }>;
            's-button': CustomElement<{ variant?: string; tone?: string; href?: string }>;
            's-link': CustomElement<{ href?: string }>;
            's-stack': CustomElement<{ gap?: string }>;
            'ui-nav-menu': CustomElement;
            'ui-title-bar': CustomElement<{ title?: string }>;
        }
    }
}

declare global {
    interface Window {
        shopify?: Record<string, unknown>;
    }
}

export {};
