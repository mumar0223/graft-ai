/**
 * Framework-free helpers for the "Last run" line on the automation pages.
 * Shared by the server loaders and the client component.
 */

export interface LastRunSummary {
  id: string;
  status: string;
  triggeredBy: string;
  /** ISO time the run started. */
  startedAt: string;
}

const TRIGGER_LABELS: Record<string, string> = {
  MANUAL: "Manual",
  CRON: "Scheduled",
  WEBHOOK: "On Push",
  STUDIO_AI: "Agent Studio",
};

export function formatRunTrigger(triggeredBy: string | null | undefined): string {
  if (!triggeredBy) return "Manual";
  return TRIGGER_LABELS[triggeredBy] ?? triggeredBy;
}

export interface RunStatusChip {
  label: string;
  className: string;
}

export function getRunStatusChip(status: string): RunStatusChip {
  switch (status) {
    case "RUNNING":
    case "QUEUED":
      return { label: "Running", className: "border-crimson/40 bg-crimson/15 text-crimson" };
    case "COMPLETED":
      return { label: "PR Opened", className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400" };
    case "STAGED":
      return { label: "Staged", className: "border-amber-500/30 bg-amber-500/10 text-amber-400" };
    case "FAILED":
      return { label: "Failed", className: "border-rose-500/30 bg-rose-500/10 text-rose-400" };
    default:
      return { label: status, className: "border-border/60 bg-secondary/50 text-muted-foreground" };
  }
}

/**
 * Relative age from two fixed timestamps. Pure, so the server and the first
 * browser render produce identical text when given the same `nowMs`.
 */
export function formatRunAge(startedAtIso: string, nowMs: number): string {
  const started = new Date(startedAtIso).getTime();
  if (!Number.isFinite(started)) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - started) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

/** Prefer whichever run started later; ties keep the live copy. */
export function pickNewerRun(
  current: LastRunSummary | null,
  candidate: LastRunSummary | null
): LastRunSummary | null {
  if (!candidate) return current;
  if (!current) return candidate;
  const a = new Date(current.startedAt).getTime();
  const b = new Date(candidate.startedAt).getTime();
  if (!Number.isFinite(b)) return current;
  if (!Number.isFinite(a)) return candidate;
  return b >= a ? candidate : current;
}
