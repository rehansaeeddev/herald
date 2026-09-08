type Tone = "default" | "success" | "info" | "critical" | "attention";

const TONE_COLOR: Record<Tone, string> = {
  default: "var(--p-color-icon-subdued, #8a8a8a)",
  success: "var(--p-color-icon-success, #29845a)",
  info: "var(--p-color-icon-info, #2c6ecb)",
  critical: "var(--p-color-icon-critical, #c9231b)",
  attention: "var(--p-color-icon-caution, #b98900)",
};

/**
 * A small status dot — the correct indicator for "unread" or an event's
 * severity. (An empty Polaris <Badge> renders its accessibility label as
 * visible text, e.g. "Info", which is the bug this replaces.)
 */
export function Dot({ tone = "default", size = 8 }: { tone?: Tone; size?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "50%",
        background: TONE_COLOR[tone],
        flex: "0 0 auto",
      }}
    />
  );
}
