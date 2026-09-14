import type { CSSProperties } from "react";

/**
 * A realistic iPhone + WhatsApp mockup for previewing a template as the CUSTOMER
 * sees it. iPhone-style chrome (Dynamic Island, iOS status bar, home indicator)
 * around a WhatsApp chat. WhatsApp/iOS colours are used because this is a
 * "screenshot" of WhatsApp — content, not the app's chrome — so it's exempt from
 * the app's neutral-surface rule.
 *
 * A business template arrives as an INCOMING message (white bubble, left, no
 * ticks). The chat scrolls; header + composer stay pinned.
 */
type Props = {
  businessName?: string;
  body: string;
  buttons?: string[];
  footer?: string;
  time?: string;
};

const WA_TEAL = "#008069";
const WA_CHAT_BG = "#efeae2";
const WA_BUBBLE = "#ffffff";
const WA_TEXT = "#111b21";
const WA_META = "#667781";
const WA_LINK = "#027eb5";

const wallpaper: CSSProperties = {
  backgroundColor: WA_CHAT_BG,
  backgroundImage:
    "radial-gradient(rgba(0,0,0,0.04) 1px, transparent 1.4px), radial-gradient(rgba(0,0,0,0.03) 1px, transparent 1.4px)",
  backgroundSize: "22px 22px, 22px 22px",
  backgroundPosition: "0 0, 11px 11px",
};

function SignalBars() {
  return (
    <span style={{ display: "inline-flex", alignItems: "flex-end", gap: 1.5, height: 11 }}>
      {[4, 6, 8, 10].map((h) => (
        <span key={h} style={{ width: 2.5, height: h, background: "#fff", borderRadius: 1 }} />
      ))}
    </span>
  );
}

function Battery() {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
      <span
        style={{
          width: 22,
          height: 11,
          border: "1px solid rgba(255,255,255,0.9)",
          borderRadius: 3,
          position: "relative",
          display: "inline-block",
        }}
      >
        <span
          style={{
            position: "absolute",
            top: 1.5,
            left: 1.5,
            bottom: 1.5,
            width: "72%",
            background: "#fff",
            borderRadius: 1,
          }}
        />
      </span>
      <span style={{ width: 1.5, height: 4, background: "rgba(255,255,255,0.9)", borderRadius: 1 }} />
    </span>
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
        {/* Teal top block: iOS status bar + Dynamic Island + WhatsApp header */}
        <div style={{ flex: "0 0 auto", background: WA_TEAL, color: "#fff", position: "relative" }}>
          {/* Status bar */}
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

          {/* WhatsApp conversation header */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "6px 12px 10px",
            }}
          >
            <span style={{ fontSize: 18, lineHeight: 1 }}>‹</span>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                background: "rgba(255,255,255,0.25)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 600,
                fontSize: 14,
              }}
            >
              {initials}
            </div>
            <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}>{businessName}</span>
              <span style={{ fontSize: 11, opacity: 0.85 }}>online</span>
            </div>
            <div style={{ marginLeft: "auto", display: "flex", gap: 14, opacity: 0.95 }}>
              <span style={{ fontSize: 15 }}>📞</span>
              <span style={{ fontSize: 15 }}>⋮</span>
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
              borderRadius: 8,
              borderTopLeftRadius: 0,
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

        {/* Composer + home indicator — pinned */}
        <div style={{ flex: "0 0 auto", background: "#f0f2f5" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px 6px" }}>
            <div
              style={{
                flex: 1,
                background: "#fff",
                borderRadius: 18,
                padding: "7px 12px",
                color: WA_META,
                fontSize: 12.5,
              }}
            >
              Message
            </div>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: WA_TEAL,
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 14,
              }}
            >
              ➤
            </div>
          </div>
          {/* iOS home indicator */}
          <div style={{ display: "flex", justifyContent: "center", paddingBottom: 7 }}>
            <div style={{ width: 120, height: 5, borderRadius: 3, background: "#111b21", opacity: 0.85 }} />
          </div>
        </div>
      </div>
    </div>
  );
}
