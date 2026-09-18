/** A simple initials avatar (a circle with the first letter of the name). */
export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
    const initial = (name.trim().charAt(0) || '?').toUpperCase();
    return (
        <span
            aria-hidden="true"
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: `${size}px`,
                height: `${size}px`,
                borderRadius: '50%',
                background: '#e3e3e3',
                color: '#5c5f62',
                fontSize: `${Math.round(size * 0.42)}px`,
                fontWeight: 600,
                flex: '0 0 auto',
            }}
        >
            {initial}
        </span>
    );
}
