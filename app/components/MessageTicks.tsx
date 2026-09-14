/**
 * WhatsApp-style delivery ticks for an outbound message.
 *  - sent      → single grey tick
 *  - delivered → double grey tick
 *  - read      → double blue tick
 *  - failed    → red "!"
 * Render only for outbound messages (inbound has no ticks).
 */
const GREY = "#8696a0"; // WhatsApp tick grey
const BLUE = "#53bdeb"; // WhatsApp read-receipt blue
const RED = "#c9231b";

export function MessageTicks({ status }: { status: string }) {
  if (status === "failed") {
    return (
      <span
        role="img"
        aria-label="Failed"
        title="Failed to send"
        style={{ color: RED, fontSize: 13, fontWeight: 700, lineHeight: 1, marginLeft: 2 }}
      >
        !
      </span>
    );
  }

  const double = status === "delivered" || status === "read";
  const color = status === "read" ? BLUE : GREY;
  const label =
    status === "read" ? "Read" : status === "delivered" ? "Delivered" : "Sent";

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      style={{ display: "inline-flex", alignItems: "center", marginLeft: 2 }}
    >
      <svg
        width={double ? 20 : 14}
        height={12}
        viewBox={double ? "0 0 20 12" : "0 0 14 12"}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M1.5 7 L5 10.5 L12 2.5"
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {double ? (
          <path
            d="M7.5 7 L11 10.5 L18 2.5"
            stroke={color}
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
      </svg>
    </span>
  );
}
