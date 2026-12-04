import type { CSSProperties } from "react";

/**
 * Shared Recharts hover styling. Recharts' default hover cursor is a solid
 * #ccc rectangle (bar charts) or line, which shows as a white block on the
 * Deep Obsidian canvas. These keep hover feedback on the crimson palette.
 */

/** Frosted, see-through tooltip panel with the cockpit border. */
export const CHART_TOOLTIP_STYLE: CSSProperties = {
  backgroundColor: "rgba(20, 13, 24, 0.82)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  border: "1px solid rgba(255, 42, 95, 0.28)",
  borderRadius: "10px",
  boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)",
  fontSize: "12px",
  color: "#F8FAFC",
};

/** Bar chart hover band: faint crimson tint with a thin crimson outline. */
export const BAR_CHART_CURSOR = {
  fill: "rgba(255, 42, 95, 0.06)",
  stroke: "rgba(255, 42, 95, 0.35)",
  strokeWidth: 1,
};

/** Line and area chart hover guide line. */
export const LINE_CHART_CURSOR = {
  stroke: "rgba(255, 42, 95, 0.45)",
  strokeWidth: 1,
  strokeDasharray: "4 4",
};
