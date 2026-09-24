import type { CSSProperties } from 'react';

/**
 * A realistic phone + WhatsApp mockup for previewing a business template as the
 * customer sees it. A business template arrives as an INCOMING message (white
 * bubble, left), under a "secure service from Meta" system notice, with the
 * template's call-to-action / quick-reply buttons attached beneath.
 *
 * WhatsApp colours are used because this is a "screenshot" OF WhatsApp —
 * content, not our app's chrome — so it's exempt from the neutral-surface rule.
 * Ported verbatim from the Node app.
 */
export type PreviewActionKind = 'visit_website' | 'quick_reply' | 'copy_code' | 'call';

export type PreviewAction = { label: string; kind?: PreviewActionKind };

type Props = {
    businessName?: string;
    subtitle?: string;
    verified?: boolean;
    securityNotice?: boolean;
    body: string;
    buttons?: string[];
    actions?: PreviewAction[];
    footer?: string;
    time?: string;
};

const WA_GREEN = '#00a884';
const WA_CHAT_BG = '#efeae2';
const WA_BUBBLE = '#ffffff';
const WA_TEXT = '#111b21';
const WA_META = '#667781';
const WA_LINK = '#027eb5';
const IOS_HEADER = '#ffffff';
const IOS_GREY = '#8e8e93';
const NOTICE_BG = '#fdf4c9';

const wallpaper: CSSProperties = {
    backgroundColor: WA_CHAT_BG,
    backgroundImage:
        'radial-gradient(rgba(0,0,0,0.04) 1px, transparent 1.4px), radial-gradient(rgba(0,0,0,0.03) 1px, transparent 1.4px)',
    backgroundSize: '22px 22px, 22px 22px',
    backgroundPosition: '0 0, 11px 11px',
};

function SignalBars({ color = '#000' }: { color?: string }) {
    return (
        <span style={{ display: 'inline-flex', alignItems: 'flex-end', gap: 1.5, height: 11 }}>
            {[4, 6, 8, 10].map((h) => (
                <span key={h} style={{ width: 2.5, height: h, background: color, borderRadius: 1 }} />
            ))}
        </span>
    );
}

function Wifi({ color = '#000' }: { color?: string }) {
    return (
        <svg width="16" height="11" viewBox="0 0 16 12" fill={color}>
            <path d="M8 11.2 5.9 8.6a3.3 3.3 0 0 1 4.2 0L8 11.2Z" />
            <path d="M8 6.1c1.6 0 3.1.6 4.2 1.6l1.4-1.7A8.4 8.4 0 0 0 8 3.3 8.4 8.4 0 0 0 2.4 6l1.4 1.7A6.3 6.3 0 0 1 8 6.1Z" opacity="0.9" />
            <path d="M8 1.1c2.6 0 5 .9 6.8 2.5l1.2-1.5A12 12 0 0 0 8-0.6 12 12 0 0 0 0 3.1l1.2 1.5A10 10 0 0 1 8 1.1Z" opacity="0.85" />
        </svg>
    );
}

function Battery({ color = '#000' }: { color?: string }) {
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
            <span
                style={{
                    width: 22,
                    height: 11,
                    border: `1px solid ${color}`,
                    borderRadius: 3,
                    position: 'relative',
                    display: 'inline-block',
                    opacity: 0.9,
                }}
            >
                <span style={{ position: 'absolute', top: 1.5, left: 1.5, bottom: 1.5, width: '72%', background: color, borderRadius: 1 }} />
            </span>
            <span style={{ width: 1.5, height: 4, background: color, borderRadius: 1, opacity: 0.9 }} />
        </span>
    );
}

function VerifiedCheck() {
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" aria-label="verified" style={{ flex: '0 0 auto' }}>
            <path
                fill={WA_GREEN}
                d="M12 2.5l2.3 1.7 2.8-.3 1.1 2.6 2.6 1.1-.3 2.8L22 12l-1.7 2.3.3 2.8-2.6 1.1-1.1 2.6-2.8-.3L12 21.5l-2.3-1.7-2.8.3-1.1-2.6-2.6-1.1.3-2.8L2 12l1.7-2.3-.3-2.8 2.6-1.1L7.1 3.9l2.8.3L12 2.5z"
            />
            <path fill="#fff" d="M10.6 14.6l-2-2-1.1 1.1 3.1 3.1 5.3-5.3-1.1-1.1z" />
        </svg>
    );
}

function ActionIcon({ kind }: { kind?: PreviewActionKind }) {
    if (kind === 'quick_reply') {
        return (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={WA_LINK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 14 4 9 9 4" />
                <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
            </svg>
        );
    }
    if (kind === 'call') {
        return (
            <svg width="14" height="14" viewBox="0 0 24 24" fill={WA_LINK}>
                <path d="M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.4 0 .8-.3 1l-2.2 2.2z" />
            </svg>
        );
    }
    if (kind === 'copy_code') {
        return (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={WA_LINK} strokeWidth="2">
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
        );
    }
    return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={WA_LINK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <polyline points="15 3 21 3 21 9" />
            <line x1="10" y1="14" x2="21" y2="3" />
        </svg>
    );
}

export function WhatsAppPhonePreview({
    businessName = 'Your store',
    subtitle = 'Business account',
    verified = true,
    securityNotice = true,
    body,
    buttons = [],
    actions,
    footer,
    time = '9:41',
}: Props) {
    const initials = businessName.trim().charAt(0).toUpperCase() || 'S';
    const resolvedActions: PreviewAction[] = actions ?? buttons.map((label) => ({ label, kind: 'visit_website' as const }));

    return (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div
                style={{
                    boxSizing: 'border-box',
                    width: 300,
                    maxWidth: '100%',
                    height: 620,
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: 46,
                    overflow: 'hidden',
                    border: '12px solid #1c1c1e',
                    boxShadow: '0 12px 36px rgba(0,0,0,0.28)',
                    background: '#000',
                    position: 'relative',
                }}
            >
                <div style={{ flex: '0 0 auto', background: IOS_HEADER, color: '#000' }}>
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '9px 20px 4px',
                            fontSize: 12.5,
                            fontWeight: 600,
                        }}
                    >
                        <span>9:41</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <SignalBars />
                            <Wifi />
                            <Battery />
                        </span>
                    </div>

                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '6px 12px 10px',
                            borderBottom: '0.5px solid #e3e3e6',
                        }}
                    >
                        <span style={{ color: WA_GREEN, fontSize: 26, lineHeight: 1, marginRight: 2 }}>‹</span>
                        <div
                            style={{
                                width: 34,
                                height: 34,
                                borderRadius: '50%',
                                background: '#e7c9a9',
                                color: '#8a5a2b',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: 15,
                                flex: '0 0 auto',
                            }}
                        >
                            {initials}
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                                <span
                                    style={{
                                        fontSize: 14,
                                        fontWeight: 700,
                                        color: '#000',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {businessName}
                                </span>
                                {verified ? <VerifiedCheck /> : null}
                            </div>
                            {subtitle ? <span style={{ fontSize: 11, color: IOS_GREY }}>{subtitle}</span> : null}
                        </div>
                    </div>
                </div>

                <div style={{ ...wallpaper, padding: '14px 12px', flex: 1, minHeight: 0, overflowY: 'auto' }}>
                    {securityNotice ? (
                        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
                            <div
                                style={{
                                    background: NOTICE_BG,
                                    color: '#5b5836',
                                    fontSize: 11,
                                    lineHeight: 1.35,
                                    textAlign: 'center',
                                    borderRadius: 8,
                                    padding: '6px 10px',
                                    maxWidth: '86%',
                                    boxShadow: '0 1px 0.5px rgba(0,0,0,0.08)',
                                }}
                            >
                                This business uses a secure service from Meta to manage this chat.
                            </div>
                        </div>
                    ) : null}

                    <div
                        style={{
                            background: WA_BUBBLE,
                            color: WA_TEXT,
                            maxWidth: '90%',
                            borderRadius: 10,
                            borderTopLeftRadius: 3,
                            padding: '7px 9px 5px',
                            boxShadow: '0 1px 0.5px rgba(0,0,0,0.13)',
                            fontSize: 13.5,
                            lineHeight: 1.4,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                        }}
                    >
                        {body}
                        {footer ? <div style={{ color: WA_META, fontSize: 11, marginTop: 6 }}>{footer}</div> : null}
                        <div style={{ color: WA_META, fontSize: 10.5, textAlign: 'right', marginTop: 2 }}>{time}</div>
                    </div>

                    {resolvedActions.length ? (
                        <div style={{ maxWidth: '90%', marginTop: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
                            {resolvedActions.map((action, index) => (
                                <div
                                    key={`${action.label}-${index}`}
                                    style={{
                                        background: WA_BUBBLE,
                                        color: WA_LINK,
                                        borderRadius: 8,
                                        padding: '9px 0',
                                        fontSize: 13.5,
                                        fontWeight: 500,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 7,
                                        boxShadow: '0 1px 0.5px rgba(0,0,0,0.13)',
                                    }}
                                >
                                    <ActionIcon kind={action.kind} />
                                    {action.label}
                                </div>
                            ))}
                        </div>
                    ) : null}
                </div>

                <div style={{ flex: '0 0 auto', background: IOS_HEADER, borderTop: '0.5px solid #e3e3e6' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px 6px' }}>
                        <div
                            style={{
                                flex: 1,
                                background: '#fff',
                                border: '0.5px solid #d1d1d6',
                                borderRadius: 18,
                                padding: '8px 14px',
                                color: IOS_GREY,
                                fontSize: 12.5,
                            }}
                        >
                            Message
                        </div>
                        <div
                            style={{
                                width: 34,
                                height: 34,
                                borderRadius: '50%',
                                background: WA_GREEN,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flex: '0 0 auto',
                            }}
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff">
                                <path d="M2.3 21 23 12 2.3 3l.02 7.02L17 12 2.32 13.98z" />
                            </svg>
                        </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: 7 }}>
                        <div style={{ width: 120, height: 5, borderRadius: 3, background: '#111b21', opacity: 0.85 }} />
                    </div>
                </div>
            </div>
        </div>
    );
}
