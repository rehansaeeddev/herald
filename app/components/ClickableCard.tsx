import type { ReactNode } from "react";

type ClickableCardProps = {
  onClick: () => void;
  selected?: boolean;
  minWidth?: number | string;
  children: ReactNode;
  ariaLabel?: string;
};

/**
 * Native <button> that looks like a Polaris Box — used wherever we want a card
 * to be one big click target (conversation rows, template rows, choice cards,
 * plan tiles). Polaris's Box doesn't accept as="button", so this wraps its
 * contents in a reset button and paints the surface with Polaris tokens.
 */
export function ClickableCard({
  onClick,
  selected,
  minWidth,
  children,
  ariaLabel,
}: ClickableCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      style={{
        all: "unset",
        cursor: "pointer",
        display: "block",
        width: "100%",
        minWidth: typeof minWidth === "number" ? `${minWidth}px` : minWidth,
        padding: 16,
        borderRadius: 8,
        border: `1px solid var(--p-color-border${selected ? "-emphasis" : ""})`,
        borderWidth: selected ? 2 : 1,
        background: selected
          ? "var(--p-color-bg-surface-selected, var(--p-color-bg-surface))"
          : "var(--p-color-bg-surface)",
        boxSizing: "border-box",
      }}
    >
      {children}
    </button>
  );
}
