import {
  CircleDashed,
  Ghost,
  HeartPulse,
  Siren,
  Skull,
  type LucideIcon,
} from "lucide-react";

/**
 * One health tier for every health badge in the cockpit. The label is the
 * factual grade; `theme` is the Kiroween line shown under it on large surfaces.
 * Scores come from `computeHealthScore()`; `null` means the repository has not
 * been scanned yet.
 */
export interface HealthTier {
  key: "a" | "b" | "c" | "refactor" | "critical" | "unscanned";
  label: string;
  theme: string;
  icon: LucideIcon;
  /** Text color for the score and icon. */
  textClass: string;
  /** Border + background for pills and the icon tile. */
  chipClass: string;
  /** Extra classes for the icon (only Critical pulses). */
  iconClass: string;
}

const TIERS: Record<HealthTier["key"], HealthTier> = {
  a: {
    key: "a",
    label: "Grade A",
    theme: "Alive",
    icon: HeartPulse,
    textClass: "text-emerald-400",
    chipClass: "border-emerald-500/30 bg-emerald-500/10",
    iconClass: "",
  },
  b: {
    key: "b",
    label: "Grade B",
    theme: "A few ghosts",
    icon: Ghost,
    textClass: "text-sky-400",
    chipClass: "border-sky-500/30 bg-sky-500/10",
    iconClass: "",
  },
  c: {
    key: "c",
    label: "Grade C",
    theme: "Haunted",
    icon: Ghost,
    textClass: "text-amber-400",
    chipClass: "border-amber-500/30 bg-amber-500/10",
    iconClass: "",
  },
  refactor: {
    key: "refactor",
    label: "Needs Refactor",
    theme: "Danger",
    icon: Siren,
    textClass: "text-[#FF2A5F]",
    chipClass: "border-[#FF2A5F]/35 bg-[#FF2A5F]/10",
    iconClass: "",
  },
  critical: {
    key: "critical",
    label: "Critical",
    theme: "Dead code walking",
    icon: Skull,
    textClass: "text-rose-400",
    chipClass: "border-rose-500/40 bg-rose-500/10",
    iconClass: "animate-pulse",
  },
  unscanned: {
    key: "unscanned",
    label: "Unscanned",
    theme: "Not dug up yet",
    icon: CircleDashed,
    textClass: "text-zinc-400",
    chipClass: "border-border/60 bg-secondary/50",
    iconClass: "",
  },
};

export function getHealthTier(score: number | null | undefined): HealthTier {
  if (score === null || score === undefined || !Number.isFinite(score)) return TIERS.unscanned;
  if (score >= 90) return TIERS.a;
  if (score >= 75) return TIERS.b;
  if (score >= 60) return TIERS.c;
  if (score >= 30) return TIERS.refactor;
  return TIERS.critical;
}
