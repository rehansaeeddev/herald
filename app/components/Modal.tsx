import { useEffect, useRef, type ReactNode } from 'react';

import { useIsMobile } from '../lib/responsive';

/**
 * Shared accessible modal, built on the native <dialog> element via
 * showModal() — which gives a focus trap (Tab stays inside, through web-component
 * shadow DOM too), Escape-to-close, and focus restoration to the trigger, for
 * free. Use this for any modal triggered from an s-page header action (an
 * s-modal's invoker command can't be driven from the page's shadow); the
 * disconnect + template picker use s-modal because they're triggered from
 * light-DOM buttons. The ::backdrop is styled in index.css.
 *
 * Responsive (Group 4): a centred card on tablet/desktop, but full-bleed on
 * phones (a 520–760px card clamped to 92vw was an awkward centred sliver). The
 * header is pinned and the body scrolls inside a bounded height, so long forms
 * scroll cleanly instead of clipping or growing the whole dialog.
 */
export function Modal({
    open,
    onClose,
    heading,
    children,
    width = 520,
}: {
    open: boolean;
    onClose: () => void;
    heading: string;
    children: ReactNode;
    width?: number;
}) {
    const ref = useRef<HTMLDialogElement>(null);
    const isMobile = useIsMobile();

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        if (open && !dialog.open) dialog.showModal();
        else if (!open && dialog.open) dialog.close();
    }, [open]);

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        // Escape fires 'cancel' — close through our handler (don't just let the
        // dialog close, so React state stays in sync).
        const onCancel = (event: Event) => {
            event.preventDefault();
            onClose();
        };
        // A click on the backdrop lands on the dialog element, outside its box.
        const onClick = (event: MouseEvent) => {
            const rect = dialog.getBoundingClientRect();
            const inside =
                event.clientX >= rect.left &&
                event.clientX <= rect.right &&
                event.clientY >= rect.top &&
                event.clientY <= rect.bottom;
            if (!inside) onClose();
        };
        dialog.addEventListener('cancel', onCancel);
        dialog.addEventListener('click', onClick);
        return () => {
            dialog.removeEventListener('cancel', onCancel);
            dialog.removeEventListener('click', onClick);
        };
    }, [onClose]);

    return (
        <dialog
            ref={ref}
            style={{
                width: isMobile ? '100vw' : width,
                height: isMobile ? '100dvh' : undefined,
                maxWidth: isMobile ? '100vw' : '92vw',
                maxHeight: isMobile ? '100dvh' : '85vh',
                margin: isMobile ? 0 : undefined,
                border: 'none',
                borderRadius: isMobile ? 0 : 12,
                padding: 0,
                // Clip the rounded corners and keep scrolling inside the body.
                overflow: 'hidden',
                boxShadow: '0 8px 40px rgba(0,0,0,0.24)',
            }}
        >
            {open ? (
                <div
                    style={{
                        display: 'flex',
                        flexDirection: 'column',
                        height: isMobile ? '100dvh' : undefined,
                        maxHeight: isMobile ? '100dvh' : '85vh',
                    }}
                >
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12,
                            padding: '16px 20px',
                            borderBottom: '1px solid var(--p-color-border, #e1e1e1)',
                            flex: '0 0 auto',
                        }}
                    >
                        <s-heading>{heading}</s-heading>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close"
                            style={{ all: 'unset', cursor: 'pointer', fontSize: 18, lineHeight: 1, color: '#6d7175' }}
                        >
                            ✕
                        </button>
                    </div>
                    <div style={{ padding: 20, overflowY: 'auto', flex: '1 1 auto' }}>{children}</div>
                </div>
            ) : null}
        </dialog>
    );
}
