// The active import id is kept in localStorage so a merchant who uploads a CSV,
// leaves, and comes back still sees its progress/report — it must survive a
// reload, not live only in component state. Wrapped in try/catch: storage can be
// blocked or throw, and the page must still work.
const KEY = 'herald.contactImportId';

export function readImportId(): number | null {
    try {
        const value = localStorage.getItem(KEY);
        const id = value ? Number(value) : NaN;
        return Number.isFinite(id) ? id : null;
    } catch {
        return null;
    }
}

export function writeImportId(id: number): void {
    try {
        localStorage.setItem(KEY, String(id));
    } catch {
        // ignore — persistence is best-effort
    }
}

export function clearImportId(): void {
    try {
        localStorage.removeItem(KEY);
    } catch {
        // ignore
    }
}
