import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Shared accessible modal, built on the native <dialog> element via
 * showModal() — which gives a focus trap (Tab stays inside, through web-component
 * shadow DOM too), Escape-to-close, and focus restoration to the trigger, for
 * free. Use this for any modal triggered from an s-page header action (an
 * s-modal's invoker command can't be driven from the page's shadow); the
 * disconnect + template picker use s-modal because they're triggered from
 * light-DOM buttons. The ::backdrop is styled in index.css.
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
                width,
                maxWidth: '92vw',
                maxHeight: '85vh',
                border: 'none',
                borderRadius: 12,
                padding: 0,
                boxShadow: '0 8px 40px rgba(0,0,0,0.24)',
            }}
        >
            {open ? (
                <div style={{ padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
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
                    {children}
                </div>
            ) : null}
        </dialog>
    );
}
