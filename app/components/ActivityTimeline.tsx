import type { CSSProperties } from 'react';

import { Dot } from './Dot';

export interface ActivityLike {
    id: string;
    tone: string;
    text: string;
    created_at: string;
}

function sameDay(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "Today" / "Yesterday" / "August 3" (with the year only when it isn't this one). */
function dayLabel(iso: string): string {
    const d = new Date(iso);
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (sameDay(d, now)) return 'Today';
    if (sameDay(d, yesterday)) return 'Yesterday';
    return d.toLocaleDateString(undefined, {
        month: 'long',
        day: 'numeric',
        ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
    });
}

function timeLabel(iso: string): string {
    return new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

const dayHeading: CSSProperties = { fontWeight: 600, fontSize: 13, color: '#6d7175', marginBottom: 10 };

/**
 * A Shopify-style activity timeline: events grouped by day, each sitting on a
 * vertical line with a status dot and an absolute time. Consumes the same items
 * the flat feed did (newest first, the API's order) — presentation only.
 */
export function ActivityTimeline({ items }: { items: ActivityLike[] }) {
    const groups: { day: string; items: ActivityLike[] }[] = [];
    for (const item of items) {
        const day = dayLabel(item.created_at);
        const last = groups[groups.length - 1];
        if (last && last.day === day) last.items.push(item);
        else groups.push({ day, items: [item] });
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {groups.map((group) => (
                <div key={group.day}>
                    <div style={dayHeading}>{group.day}</div>
                    <div style={{ position: 'relative' }}>
                        {/* The timeline spine, centred under the dots (dot 8px at left 3 → centre 7). */}
                        <div
                            aria-hidden="true"
                            style={{ position: 'absolute', left: 6, top: 8, bottom: 8, width: 2, background: 'var(--p-color-border, #e1e1e1)' }}
                        />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            {group.items.map((item) => (
                                <div
                                    key={item.id}
                                    style={{ position: 'relative', paddingLeft: 26, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}
                                >
                                    <span style={{ position: 'absolute', left: 3, top: 4 }}>
                                        <Dot tone={item.tone} />
                                    </span>
                                    <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{item.text}</span>
                                    <span style={{ color: '#6d7175', fontSize: 13, whiteSpace: 'nowrap', flexShrink: 0 }}>
                                        {timeLabel(item.created_at)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
