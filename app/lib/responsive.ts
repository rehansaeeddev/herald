import { useMediaQuery } from './hooks/useMediaQuery';

/**
 * The one source of truth for breakpoints. Everything that needs to branch on
 * width imports from here — no more hardcoded 768 scattered around.
 *
 *   mobile   <= 767px   phone (Shopify mobile app, App Store review)
 *   tablet   768–1023px tablet / split view
 *   desktop  >= 1024px  the layout the merchant designed — must stay unchanged
 *                       (the >= 1280 guarantee lives comfortably inside this)
 */
export const MOBILE_MAX = 767;
export const TABLET_MAX = 1023;

export const MEDIA = {
    /** Phone. */
    mobile: `(max-width: ${MOBILE_MAX}px)`,
    /** Tablet / split view only. */
    tablet: `(min-width: ${MOBILE_MAX + 1}px) and (max-width: ${TABLET_MAX}px)`,
    /** Anything below the desktop layout (phone + tablet). */
    belowDesktop: `(max-width: ${TABLET_MAX}px)`,
    /** The untouched desktop layout. */
    desktop: `(min-width: ${TABLET_MAX + 1}px)`,
} as const;

export type Breakpoint = 'mobile' | 'tablet' | 'desktop';

/** True at <= 767px. */
export function useIsMobile(): boolean {
    return useMediaQuery(MEDIA.mobile);
}

/** True at 768–1023px. */
export function useIsTablet(): boolean {
    return useMediaQuery(MEDIA.tablet);
}

/** True for phone + tablet (anything below the desktop layout). */
export function useBelowDesktop(): boolean {
    return useMediaQuery(MEDIA.belowDesktop);
}

/** The current bucket. Prefer the boolean hooks / CSS where either works. */
export function useBreakpoint(): Breakpoint {
    const mobile = useIsMobile();
    const tablet = useIsTablet();
    return mobile ? 'mobile' : tablet ? 'tablet' : 'desktop';
}
