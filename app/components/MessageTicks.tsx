/**
 * WhatsApp-style delivery ticks for an outbound message.
 *  - sent      → single grey tick
 *  - delivered → double grey tick
 *  - read      → double blue tick
 *  - failed    → red "!"
 * Render this only for outbound messages (inbound has no ticks).
 */
const GREY = "var(--p-color-icon-subdued, #8a8a8a)";
const READ_BLUE = "#34B7F1"; // WhatsApp read-receipt blue
const RED = "var(--p-color-icon-critical, #c9231b)";

export function MessageTicks({ status }: { status: string }) {
  if (status === "failed") {
    return (
      <span
        role="img"
        aria-label="Failed"
        title="Failed to send"
        style={{ color: RED, fontSize: 12, fontWeight: 700, lineHeight: 1 }}
      >
        !
      </span>
    );
  }

  const double = status === "delivered" || status === "read";
  const color = status === "read" ? READ_BLUE : GREY;
  const label =
    status === "read" ? "Read" : status === "delivered" ? "Delivered" : "Sent";

  return (
    <span role="img" aria-label={label} title={label} style={{ display: "inline-flex", alignItems: "center" }}>
      <svg
        width={double ? 18 : 12}
        height={11}
        viewBox={double ? "0 0 18 11" : "0 0 12 11"}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M1 6 L4.2 9.2 L10 2"
          stroke={color}
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {double ? (
          <path
            d="M7 6 L10.2 9.2 L16 2"
            stroke={color}
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
      </svg>
    </span>
  );
}
