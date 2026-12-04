import * as React from "react";
import { getHealthTier } from "@/lib/ui/health-tier";

interface HealthPillProps {
  /** Health score 0–100, or null when the repository is unscanned. */
  score: number | null;
  /** Text after the score, e.g. "Health" → "48% Health". Empty for the bare score. */
  suffix?: string;
  /** Extra layout classes (padding, radius, font size). */
  className?: string;
  /** Icon size classes. */
  iconClassName?: string;
}

/**
 * Health badge colored and iconed by the shared health tier, so a low score
 * never shows in "healthy" green.
 */
export function HealthPill({
  score,
  suffix = "Health",
  className = "px-2.5 py-1 rounded-full text-xs",
  iconClassName = "h-3.5 w-3.5",
}: HealthPillProps): React.JSX.Element {
  const tier = getHealthTier(score);
  const Icon = tier.icon;
  const text = score === null ? tier.label : `${score}%${suffix ? ` ${suffix}` : ""}`;
  return (
    <span
      title={`${tier.label} · ${tier.theme}`}
      className={`inline-flex items-center gap-1.5 border font-mono font-bold ${tier.chipClass} ${tier.textClass} ${className}`}
    >
      <Icon className={`${iconClassName} shrink-0 ${tier.iconClass}`} aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
