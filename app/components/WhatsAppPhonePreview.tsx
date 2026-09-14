import type { CSSProperties } from "react";

/**
 * A realistic iPhone + WhatsApp (iOS) mockup for previewing a template as the
 * customer sees it. iOS WhatsApp differs from Android: a LIGHT header (not teal)
 * with the contact centered (avatar above name), green back-chevron and
 * call/video icons, a black iOS status bar, and the beige chat wallpaper.
 *
 * WhatsApp/iOS colours are used because this is a "screenshot" of WhatsApp —
 * content, not the app's chrome — so it's exempt from the neutral-surface rule.
 * A business template arrives as an INCOMING message (white bubble, left).
 */
type Props = {
  businessName?: string;
  body: string;
  buttons?: string[];
  footer?: string;
  time?: string;
};

const WA_GREEN = "#00a884"; // iOS WhatsApp accent (chevron/icons)
const WA_CHAT_BG = "#efeae2";
const WA_BUBBLE = "#ffffff";
const WA_TEXT = "#111b21";
const WA_META = "#667781";
const WA_LINK = "#027eb5";
const IOS_HEADER = "#f6f6f6";
const IOS_GREY = "#8e8e93";

const wallpaper: CSSProperties = {
  backgroundColor: WA_CHAT_BG,
  backgroundImage:
    "radial-gradient(rgba(0,0,0,0.04) 1px, transparent 1.4px), radial-gradient(rgba(0,0,0,0.03) 1px, transparent 1.4px)",
  backgroundSize: "22px 22px, 22px 22px",
  backgroundPosition: "0 0, 11px 11px",
};

function SignalBars({ color = "#000" }: { color?: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "flex-end", gap: 1.5, height: 11 }}>
      {[4, 6, 8, 10].map((h) => (
        <span key={h} style={{ width: 2.5, height: h, background: color, borderRadius: 1 }} />
      ))}
    </span>
  );
}

function Battery({ color = "#000" }: { color?: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
      <span
        style={{
          width: 22,
          height: 11,
          border: `1px solid ${color}`,
          borderRadius: 3,
          position: "relative",
          display: "inline-block",
          opacity: 0.9,
        }}
      >
        <span style={{ position: "absolute", top: 1.5, left: 1.5, bottom: 1.5, width: "72%", background: color, borderRadius: 1 }} />
      </span>
      <span style={{ width: 1.5, height: 4, background: color, borderRadius: 1, opacity: 0.9 }} />
    </span>
  );
}

function VideoIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={WA_GREEN} strokeWidth="1.8" strokeLinejoin="round">
      <rect x="2.5" y="6.5" width="13" height="11" rx="2.5" />
      <path d="M15.5 10.5 L21 7.5 V16.5 L15.5 13.5 Z" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill={WA_GREEN}>
      <path d="M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.2.2 2.4.6 3.6.1.4 0 .8-.3 1l-2.2 2.2z" />
    </svg>
  );
}

export function WhatsAppPhonePreview({
  businessName = "Your store",
  body,
  buttons = [],
  footer,
  time = "now",
}: Props) {
  const initials = businessName.trim().charAt(0).toUpperCase() || "S";

  return (
    <div style={{ display: "flex", justifyContent: "center" }}>
      <div
        style={{
          boxSizing: "border-box",
          width: 300,
          height: 620,
          display: "flex",
          flexDirection: "column",
          borderRadius: 46,
          overflow: "hidden",
          border: "12px solid #1c1c1e",
          boxShadow: "0 12px 36px rgba(0,0,0,0.28)",
          background: "#000",
          position: "relative",
        }}
      >
        {/* Light iOS top block: status bar + Dynamic Island + WhatsApp header */}
        <div style={{ flex: "0 0 auto", background: IOS_HEADER, color: "#000", position: "relative" }}>
          {/* Status bar (dark text on light bg) */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "9px 20px 4px",
              fontSize: 12.5,
              fontWeight: 600,
            }}
          >
            <span>9:41</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <SignalBars />
              <span style={{ fontSize: 11, fontWeight: 600 }}>5G</span>
              <Battery />
            </span>
          </div>

          {/* Dynamic Island */}
          <div
            style={{
              position: "absolute",
              top: 8,
              left: "50%",
              transform: "translateX(-50%)",
              width: 92,
              height: 26,
              background: "#000",
              borderRadius: 16,
            }}
          />

          {/* iOS WhatsApp nav bar: contact centered in normal flow (so it never
              clips), chevron + icons anchored to the sides. Extra top padding
              clears the Dynamic Island. */}
          <div
            style={{
              position: "relative",
              display: "flex",
              justifyContent: "center",
              padding: "20px 46px 10px",
              borderBottom: "0.5px solid #d1d1d6",
            }}
          >
            <span
              style={{
                position: "absolute",
                left: 12,
                bottom: 16,
                color: WA_GREEN,
                fontSize: 26,
                lineHeight: 1,
              }}
            >
              ‹
            </span>

            {/* Centered contact (normal flow → nav bar grows to fit) */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: "50%",
                  background: "#d7d7db",
                  color: "#5b5b60",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 600,
                  fontSize: 13,
                }}
              >
                {initials}
              </div>
              <span style={{ fontSize: 12, fontWeight: 600, color: "#000", marginTop: 2 }}>
                {businessName}
              </span>
              <span style={{ fontSize: 9.5, color: IOS_GREY, marginTop: 1 }}>online</span>
            </div>

            <div
              style={{
                position: "absolute",
                right: 12,
                bottom: 14,
                display: "flex",
                alignItems: "center",
                gap: 16,
              }}
            >
              <VideoIcon />
              <PhoneIcon />
            </div>
          </div>
        </div>

        {/* Chat area — scrolls */}
        <div style={{ ...wallpaper, padding: "16px 12px", flex: 1, minHeight: 0, overflowY: "auto" }}>
          <div
            style={{
              background: WA_BUBBLE,
              color: WA_TEXT,
              maxWidth: "88%",
              borderRadius: 14,
              borderTopLeftRadius: 3,
              padding: "7px 9px 5px",
              boxShadow: "0 1px 0.5px rgba(0,0,0,0.13)",
              fontSize: 13.5,
              lineHeight: 1.4,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {body}
            {footer ? (
              <div style={{ color: WA_META, fontSize: 11, marginTop: 6 }}>{footer}</div>
            ) : null}
            <div style={{ color: WA_META, fontSize: 10.5, textAlign: "right", marginTop: 2 }}>
              {time}
            </div>
            {buttons.length ? (
              <div style={{ marginTop: 6, borderTop: "1px solid #e9edef" }}>
                {buttons.map((b) => (
                  <div
                    key={b}
                    style={{
                      color: WA_LINK,
                      textAlign: "center",
                      fontSize: 13.5,
                      fontWeight: 500,
                      padding: "8px 0 4px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                    }}
                  >
                    <span style={{ fontSize: 13 }}>↗</span>
                    {b}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* iOS composer + home indicator — pinned */}
        <div style={{ flex: "0 0 auto", background: IOS_HEADER, borderTop: "0.5px solid #d1d1d6" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px 6px" }}>
            <span style={{ color: WA_GREEN, fontSize: 24, lineHeight: 1 }}>+</span>
            <div
              style={{
                flex: 1,
                background: "#fff",
                border: "0.5px solid #d1d1d6",
                borderRadius: 16,
                padding: "6px 12px",
                color: IOS_GREY,
                fontSize: 12.5,
              }}
            >
              Message
            </div>
            <span style={{ color: IOS_GREY, fontSize: 16 }}>🎤</span>
          </div>
          <div style={{ display: "flex", justifyContent: "center", paddingBottom: 7 }}>
            <div style={{ width: 120, height: 5, borderRadius: 3, background: "#111b21", opacity: 0.85 }} />
          </div>
        </div>
      </div>
    </div>
  );
}
