/**
 * Shared, framework-free pipeline stage model. Used by the Inngest pipeline,
 * the SSE routes, the dashboard loader, and every pipeline view so that a
 * stage's status and timer always come from that stage's own saved record.
 */

export const PIPELINE_STAGE_COUNT = 5;

export type StageKey = "step1" | "step2" | "step3" | "step4" | "step5";

export type StageStatus = "pending" | "running" | "done" | "staged" | "failed";

/** A run is finished once it reaches one of these statuses. */
export const TERMINAL_RUN_STATUSES = ["COMPLETED", "STAGED", "FAILED"] as const;

/** A run with no stage progress for this long is treated as lost and marked FAILED. */
export const STALE_RUN_MS = 10 * 60 * 1000;

/** Cap for the staged PR description saved on `step5.prBody`. */
export const STAGED_PR_BODY_MAX_CHARS = 12000;

export interface StageLogEntry {
  logs?: string[];
  toolCalls?: string[];
  status?: string;
  /** ISO time the stage began. Stage 1 uses the run's own start time. */
  startedAt?: string;
  /** ISO time the stage finished. */
  completedAt?: string;
  /** Saved stage duration in milliseconds, measured from startedAt. */
  durationMs?: number;
  /** Human-readable saved duration, e.g. "4.25s". */
  duration?: string;
  error?: string;
  /** Stage 4: verification attempts used and allowed. */
  attempts?: number;
  maxAttempts?: number;
  verificationMode?: "e2b" | "static_ast";
  /** Stage 5: pull request opened for this run. */
  prUrl?: string;
  prNumber?: number;
  branchName?: string;
  /**
   * Stage 5, staged runs only: the PR title and description the pipeline built
   * (version table, blast radius, Gemini upgrade notes, verification). The
   * Approve push reuses them so a reviewed PR is as detailed as an automatic one.
   */
  prTitle?: string;
  prBody?: string;
}

export interface PipelineRunLike {
  id?: string;
  status?: string | null;
  stage?: number | null;
  stageLogs?: unknown;
  startedAt?: string | Date | null;
  completedAt?: string | Date | null;
}

export function stageKey(stageId: number): StageKey {
  return `step${stageId}` as StageKey;
}

export function isTerminalRunStatus(status: string | null | undefined): boolean {
  return (TERMINAL_RUN_STATUSES as readonly string[]).includes(String(status));
}

export function isActiveRunStatus(status: string | null | undefined): boolean {
  return status === "RUNNING" || status === "QUEUED";
}

/** A finished run that passed verification (with or without an opened PR). */
export function isSuccessfulRunStatus(status: string | null | undefined): boolean {
  return status === "COMPLETED" || status === "STAGED";
}

export function readStageLogs(stageLogs: unknown): Partial<Record<StageKey, StageLogEntry>> {
  if (!stageLogs || typeof stageLogs !== "object" || Array.isArray(stageLogs)) return {};
  return stageLogs as Partial<Record<StageKey, StageLogEntry>>;
}

export function readStageEntry(stageLogs: unknown, stageId: number): StageLogEntry | null {
  const entry = readStageLogs(stageLogs)[stageKey(stageId)];
  return entry && typeof entry === "object" ? entry : null;
}

function toMs(value: string | Date | null | undefined): number | null {
  if (!value) return null;
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * The status of one stage, read from that stage's own record. A stage that
 * finished stays done no matter what the run does afterwards.
 */
export function getStageStatus(run: PipelineRunLike | null | undefined, stageId: number): StageStatus {
  if (!run) return "pending";
  const entry = readStageEntry(run.stageLogs, stageId);
  const entryStatus = entry?.status;

  if (entryStatus === "completed") return "done";
  if (entryStatus === "staged") return "staged";
  if (entryStatus === "failed" || entryStatus === "aborted") return "failed";

  const current = Number(run.stage) || 0;
  if (isActiveRunStatus(run.status) && current === stageId) return "running";
  // The stage that was current when the run failed (timeout, crash) is the failed one.
  if (run.status === "FAILED" && current === stageId) return "failed";
  return "pending";
}

/** When the stage's timer started, in server milliseconds. */
export function getStageStartMs(run: PipelineRunLike | null | undefined, stageId: number): number | null {
  if (!run) return null;
  const entry = readStageEntry(run.stageLogs, stageId);
  const fromEntry = toMs(entry?.startedAt);
  if (fromEntry !== null) return fromEntry;
  // Stage 1 is current from the moment the run is created.
  return stageId === 1 ? toMs(run.startedAt) : null;
}

/** Saved duration for a finished stage, in milliseconds. Supports older "1.23s" records. */
export function getStageDurationMs(entry: StageLogEntry | null | undefined): number | null {
  if (!entry) return null;
  if (typeof entry.durationMs === "number" && Number.isFinite(entry.durationMs)) {
    return Math.max(0, entry.durationMs);
  }
  if (typeof entry.duration === "string") {
    const seconds = Number.parseFloat(entry.duration);
    if (Number.isFinite(seconds)) return Math.max(0, Math.round(seconds * 1000));
  }
  return null;
}

/** Formats milliseconds the same way stage durations are saved: "4.25s" or "2m 05s". */
export function formatStageDuration(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe < 60_000) return `${(safe / 1000).toFixed(2)}s`;
  const totalSec = Math.floor(safe / 1000);
  return `${Math.floor(totalSec / 60)}m ${String(totalSec % 60).padStart(2, "0")}s`;
}

/** Live ticking label with one decimal place under a minute. */
export function formatLiveElapsed(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe < 60_000) return `${(safe / 1000).toFixed(1)}s`;
  const totalSec = Math.floor(safe / 1000);
  return `${Math.floor(totalSec / 60)}m ${String(totalSec % 60).padStart(2, "0")}s`;
}

/** The most recent sign of progress on a run: its start or any stage start/finish. */
export function getLastProgressMs(run: PipelineRunLike): number | null {
  let latest = toMs(run.startedAt);
  const logs = readStageLogs(run.stageLogs);
  for (const entry of Object.values(logs)) {
    if (!entry || typeof entry !== "object") continue;
    for (const candidate of [toMs(entry.startedAt), toMs(entry.completedAt)]) {
      if (candidate !== null && (latest === null || candidate > latest)) latest = candidate;
    }
  }
  return latest;
}

/** True when an active run has made no stage progress for STALE_RUN_MS. */
export function isStaleRun(run: PipelineRunLike, nowMs: number): boolean {
  if (!isActiveRunStatus(run.status)) return false;
  const last = getLastProgressMs(run);
  return last !== null && nowMs - last > STALE_RUN_MS;
}

export const STALE_RUN_ERROR = "No stage progress for 10 minutes. The sweep can be re-run.";
