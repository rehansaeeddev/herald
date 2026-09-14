import type { CSSProperties } from "react";

/**
 * A realistic WhatsApp phone mockup for previewing a template as the CUSTOMER
 * sees it. This is a "screenshot" of WhatsApp, so it uses WhatsApp's own colours
 * (teal header, beige chat wallpaper) — that's content, not the app's chrome, so
 * it's exempt from the app's neutral-surface rule.
 *
 * A business template arrives on the customer's phone as an INCOMING message
 * (white bubble, left, no ticks), optionally with tappable buttons beneath.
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

// Subtle wallpaper texture (faint dots) — evokes WhatsApp's doodle bg without
// copying its artwork.
const wallpaper: CSSProperties = {
  backgroundColor: WA_CHAT_BG,
  backgroundImage:
    "radial-gradient(rgba(0,0,0,0.04) 1px, transparent 1.4px), radial-gradient(rgba(0,0,0,0.03) 1px, transparent 1.4px)",
  backgroundSize: "22px 22px, 22px 22px",
  backgroundPosition: "0 0, 11px 11px",
};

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
          width: 300,
          height: 520,
          display: "flex",
          flexDirection: "column",
          borderRadius: 28,
          overflow: "hidden",
          border: "10px solid #111b21",
          boxShadow: "0 8px 30px rgba(0,0,0,0.18)",
          background: "#000",
        }}
      >
        {/* Header — pinned */}
        <div
          style={{
            flex: "0 0 auto",
            background: WA_TEAL,
            color: "#fff",
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 12px",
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

        {/* Chat area — scrolls; header + composer stay pinned */}
        <div
          style={{
            ...wallpaper,
            padding: "16px 12px",
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
          }}
        >
          {/* Incoming (business) message bubble */}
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
            <div
              style={{
                color: WA_META,
                fontSize: 10.5,
                textAlign: "right",
                marginTop: 2,
              }}
            >
              {time}
            </div>

            {/* Buttons render inside the message card in WhatsApp, divided */}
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

        {/* Composer strip (visual only) — pinned */}
        <div
          style={{
            flex: "0 0 auto",
            background: "#f0f2f5",
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 10px",
          }}
        >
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
      </div>
    </div>
  );
}
