import { useEffect, useState } from 'react';

/**
 * Reactive `matchMedia`. SSR/first-paint safe (falls back to false when there's
 * no window), and re-renders when the match changes. Used to switch the Settings
 * page between the desktop two-column view and the mobile list → page flow.
 */
export function useMediaQuery(query: string): boolean {
    const [matches, setMatches] = useState(() =>
        typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : false,
    );

    useEffect(() => {
        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
        const mql = window.matchMedia(query);
        const onChange = () => setMatches(mql.matches);
        onChange();
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
    }, [query]);

    return matches;
}
