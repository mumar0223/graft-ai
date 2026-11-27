"use client";

import * as React from "react";
import {
  isActiveRunStatus,
  isTerminalRunStatus,
} from "@/lib/automation/pipeline-stages";
import type { LastRunSummary } from "@/lib/automation/last-run";
import type { FloatingToastState } from "@/components/ui/floating-toast";

export interface PipelineRunSnapshot {
  id: string;
  repositoryId: string;
  status: string;
  stage: number;
  currentStageName: string | null;
  stageLogs: unknown;
  summary: string | null;
  error: string | null;
  /** MANUAL, CRON, WEBHOOK, or STUDIO_AI. */
  triggeredBy?: string;
  startedAt: string;
  completedAt: string | null;
}

export interface PipelineToast {
  type: "SUCCESS" | "ERROR";
  message: string;
  actionUrl?: string;
  actionLabel?: string;
}

/**
 * Maps a pipeline toast to the shared floating toast. Memoize the result on
 * `toast`: a new object each render would restart the toast's dismiss timer.
 */
export function toFloatingToast(
  toast: PipelineToast | null,
  defaultActionLabel: string
): FloatingToastState | null {
  if (!toast) return null;
  return {
    type: toast.type,
    message: toast.message,
    ...(toast.actionUrl
      ? { actionHref: toast.actionUrl, actionLabel: toast.actionLabel || defaultActionLabel }
      : {}),
  };
}

interface UsePipelineRunOptions {
  repositoryId: string;
  repositoryName: string;
  /** Show this specific run instead of the repository's latest one. */
  initialJobId?: string;
}

export interface UsePipelineRunResult {
  run: PipelineRunSnapshot | null;
  loading: boolean;
  isTriggering: boolean;
  isRunning: boolean;
  /** Difference between the server clock and this browser's clock. */
  serverOffsetMs: number;
  toast: PipelineToast | null;
  dismissToast: () => void;
  trigger: () => Promise<void>;
  selectedStageId: number;
  selectStage: (stageId: number) => void;
}

function parseEventData(raw: string): { scanJob?: PipelineRunSnapshot | null; serverNow?: number } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as { scanJob?: PipelineRunSnapshot | null; serverNow?: number })
      : null;
  } catch {
    return null;
  }
}

/** The "Last run" summary of a streamed run snapshot. */
export function snapshotToLastRun(run: PipelineRunSnapshot | null): LastRunSummary | null {
  if (!run || !run.startedAt) return null;
  return {
    id: run.id,
    status: run.status,
    triggeredBy: run.triggeredBy || "MANUAL",
    startedAt: run.startedAt,
  };
}

function clampStage(stage: number | null | undefined): number {
  return Math.min(Math.max(Number(stage) || 1, 1), 5);
}

/**
 * In-memory run cache, like TanStack Query's default cache: it lives only in this
 * browser tab's memory, so a reload or closing the tab clears it. Keyed by repository
 * (latest run) or repository + run ID. A cached `null` means "confirmed no runs".
 * Never touched on the server, so it can't leak between users during SSR.
 */
const pipelineRunCache = new Map<string, PipelineRunSnapshot | null>();
let cachedServerOffsetMs = 0;

function cacheKeyFor(repositoryId: string, jobId?: string): string {
  return jobId ? `${repositoryId}::${jobId}` : repositoryId;
}

function readCachedRun(key: string): { hit: boolean; run: PipelineRunSnapshot | null } {
  if (typeof window === "undefined" || !pipelineRunCache.has(key)) return { hit: false, run: null };
  return { hit: true, run: pipelineRunCache.get(key) ?? null };
}

function writeCachedRun(key: string, run: PipelineRunSnapshot | null): void {
  if (typeof window === "undefined") return;
  pipelineRunCache.set(key, run);
}

/**
 * One pipeline run per repository, streamed over SSE.
 *
 * - Every piece of state is tagged with its repository, so switching repositories
 *   can never show another repository's run, toast, or selected stage.
 * - Only events for the current repository and the expected run are applied, so a
 *   previous run can never overwrite the new one after Run is clicked.
 * - The browser closes its EventSource on `done`, which stops automatic reconnects
 *   from replaying an old finished run.
 * - The success toast appears only for a run that finished while it was being watched.
 */
export function usePipelineRun({
  repositoryId,
  repositoryName,
  initialJobId,
}: UsePipelineRunOptions): UsePipelineRunResult {
  const viewKey = cacheKeyFor(repositoryId, initialJobId);
  // Start from the cached run so returning to a repository shows its stages instantly.
  const [run, setRun] = React.useState<PipelineRunSnapshot | null>(() => readCachedRun(viewKey).run);
  const [loadedKey, setLoadedKey] = React.useState<string | null>(() =>
    readCachedRun(viewKey).hit ? viewKey : null
  );
  const [isTriggering, setIsTriggering] = React.useState(false);
  const [toastState, setToastState] = React.useState<{ repoId: string; toast: PipelineToast } | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = React.useState(() =>
    typeof window === "undefined" ? 0 : cachedServerOffsetMs
  );
  // A user-picked stage stays selected until the user picks another or starts a new run.
  const [userSelectedStage, setUserSelectedStage] = React.useState<{ repoId: string; stageId: number } | null>(null);

  const runRef = React.useRef<PipelineRunSnapshot | null>(null);
  const eventSourceRef = React.useRef<EventSource | null>(null);
  const connectionSeqRef = React.useRef(0);
  const expectedJobIdRef = React.useRef<string | null>(initialJobId ?? null);
  const watchedRunningIdsRef = React.useRef<Set<string>>(new Set());
  const repositoryIdRef = React.useRef(repositoryId);
  const serverOffsetRef = React.useRef(serverOffsetMs);
  const mountedRef = React.useRef(true);

  const applyRun = React.useCallback((next: PipelineRunSnapshot | null, key: string) => {
    runRef.current = next;
    writeCachedRun(key, next);
    setRun(next);
    setLoadedKey(key);
  }, []);

  const closeStream = React.useCallback(() => {
    connectionSeqRef.current += 1;
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
  }, []);

  const connect = React.useCallback(
    (jobId: string | undefined, key: string) => {
      closeStream();
      const seq = connectionSeqRef.current;
      const forRepoId = repositoryId;
      const params = new URLSearchParams({ repositoryId: forRepoId });
      if (jobId) params.set("scanJobId", jobId);

      let es: EventSource;
      try {
        es = new EventSource(`/api/modernize/stream?${params.toString()}`);
      } catch {
        return;
      }
      eventSourceRef.current = es;

      // Returns undefined when the event belongs to a stale connection, another
      // repository, or a run other than the one this view is waiting for.
      const accept = (raw: string): PipelineRunSnapshot | null | undefined => {
        if (seq !== connectionSeqRef.current || repositoryIdRef.current !== forRepoId) return undefined;
        const data = parseEventData(raw);
        if (!data) return undefined;
        if (typeof data.serverNow === "number") {
          serverOffsetRef.current = data.serverNow - Date.now();
          cachedServerOffsetMs = serverOffsetRef.current;
          setServerOffsetMs(serverOffsetRef.current);
        }
        const job = data.scanJob ?? null;
        if (job && job.repositoryId !== forRepoId) return undefined;
        const expected = expectedJobIdRef.current;
        if (expected && job && job.id !== expected) return undefined;
        return job;
      };

      es.onmessage = (event: MessageEvent<string>) => {
        const job = accept(event.data);
        if (job === undefined) return;
        if (job && isActiveRunStatus(job.status)) watchedRunningIdsRef.current.add(job.id);
        applyRun(job, key);
      };

      es.addEventListener("done", (event: MessageEvent<string>) => {
        // Close on done so the browser does not reconnect and replay this finished run.
        es.close();
        if (eventSourceRef.current === es) eventSourceRef.current = null;

        const job = accept(event.data);
        if (job === undefined) return;
        applyRun(job, key);

        if (!job || !watchedRunningIdsRef.current.has(job.id) || !isTerminalRunStatus(job.status)) {
          return;
        }
        watchedRunningIdsRef.current.delete(job.id);
        const reviewUrl = `/dashboard/migration-studio/review?repo=${job.repositoryId}&job=${job.id}`;
        const toast: PipelineToast =
          job.status === "COMPLETED"
            ? {
                type: "SUCCESS",
                message: "All 5 stages passed and the pull request is open on GitHub.",
                actionUrl: reviewUrl,
                actionLabel: "Review Diffs →",
              }
            : job.status === "STAGED"
            ? {
                type: "SUCCESS",
                message: job.summary?.startsWith("No ghosts found")
                  ? "No ghosts found: every upgradable package is already current."
                  : "Verified and waiting for your approval. Nothing reached GitHub yet.",
                actionUrl: reviewUrl,
                actionLabel: "See Code Diff →",
              }
            : { type: "ERROR", message: job.summary || job.error || "Pipeline sweep failed." };
        setToastState({ repoId: forRepoId, toast });
        window.dispatchEvent(new CustomEvent("graft:fetch-notifications"));
      });

      es.onerror = () => {
        if (seq === connectionSeqRef.current && repositoryIdRef.current === forRepoId) {
          setLoadedKey(key);
        }
      };
    },
    [repositoryId, applyRun, closeStream]
  );

  React.useEffect(() => {
    mountedRef.current = true;
    repositoryIdRef.current = repositoryId;
    expectedJobIdRef.current = initialJobId ?? null;
    connect(initialJobId, viewKey);

    return () => {
      mountedRef.current = false;
      closeStream();
    };
  }, [repositoryId, initialJobId, viewKey, connect, closeStream]);

  const trigger = React.useCallback(async () => {
    if (isTriggering) return;
    const repoAtClick = repositoryId;
    const repoKey = cacheKeyFor(repoAtClick);
    const previousRun = runRef.current;
    const previousLatest = readCachedRun(repoKey);
    // A failed trigger puts back exactly what was cached and shown before the click.
    const restorePrevious = () => {
      if (previousLatest.hit) writeCachedRun(repoKey, previousLatest.run);
      else pipelineRunCache.delete(repoKey);
      applyRun(previousRun, viewKey);
    };

    // Stop listening to the previous run before anything else, so none of its
    // events can land on top of the new run.
    closeStream();
    expectedJobIdRef.current = null;
    setUserSelectedStage(null);
    setIsTriggering(true);
    setToastState(null);

    const startedAt = new Date(Date.now() + serverOffsetRef.current).toISOString();
    applyRun(
      {
        id: "",
        repositoryId: repoAtClick,
        status: "RUNNING",
        stage: 1,
        currentStageName: "Dependency Sentinel",
        stageLogs: {
          step1: {
            logs: [`[DependencySentinel] Starting fresh modernization sweep for ${repositoryName}...`],
            toolCalls: ["read_package_manifest"],
            status: "running",
            startedAt,
          },
        },
        summary: null,
        error: null,
        triggeredBy: "MANUAL",
        startedAt,
        completedAt: null,
      },
      repoKey
    );

    try {
      const res = await fetch("/api/modernize/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryId: repoAtClick }),
      });
      const data = (await res.json().catch(() => ({}))) as { scanJobId?: string; error?: string };
      if (!mountedRef.current || repositoryIdRef.current !== repoAtClick) return;

      if (!res.ok || !data.scanJobId) {
        restorePrevious();
        setToastState({
          repoId: repoAtClick,
          toast: {
            type: "ERROR",
            message: data.error || "The pipeline worker isn't answering. Nothing started; try again in a minute.",
          },
        });
        return;
      }
      expectedJobIdRef.current = data.scanJobId;
      watchedRunningIdsRef.current.add(data.scanJobId);
      connect(data.scanJobId, repoKey);
    } catch {
      if (!mountedRef.current || repositoryIdRef.current !== repoAtClick) return;
      restorePrevious();
      setToastState({
        repoId: repoAtClick,
        toast: { type: "ERROR", message: "Couldn't start the sweep. Nothing ran; try again in a moment." },
      });
    } finally {
      if (mountedRef.current) setIsTriggering(false);
    }
  }, [isTriggering, repositoryId, repositoryName, viewKey, closeStream, applyRun, connect]);

  const selectStage = React.useCallback(
    (stageId: number) => setUserSelectedStage({ repoId: repositoryId, stageId }),
    [repositoryId]
  );

  const dismissToast = React.useCallback(() => setToastState(null), []);

  // Everything below is derived for the repository on screen. When the state still holds
  // another repository's run (props changed without a remount), fall back to the cache.
  const ownRun = run && run.repositoryId === repositoryId ? run : null;
  const cached = ownRun ? null : readCachedRun(viewKey);
  const visibleRun = ownRun ?? cached?.run ?? null;
  const selectedStageId =
    userSelectedStage && userSelectedStage.repoId === repositoryId
      ? userSelectedStage.stageId
      : clampStage(visibleRun?.stage);

  return {
    run: visibleRun,
    loading: !ownRun && loadedKey !== viewKey && !cached?.hit,
    isTriggering,
    isRunning: isActiveRunStatus(visibleRun?.status),
    serverOffsetMs,
    toast: toastState && toastState.repoId === repositoryId ? toastState.toast : null,
    dismissToast,
    trigger,
    selectedStageId,
    selectStage,
  };
}

/**
 * Current server time, ticking every `intervalMs` while `active`. Recomputed from
 * the clock on every tick (never incremented), the same way the Agent Studio
 * thinking timer works, so a remount shows the real elapsed time.
 */
export function useServerNow(active: boolean, serverOffsetMs: number, intervalMs = 100): number {
  const [now, setNow] = React.useState(() => Date.now() + serverOffsetMs);

  React.useEffect(() => {
    const update = () => setNow(Date.now() + serverOffsetMs);
    const first = setTimeout(update, 0);
    if (!active) return () => clearTimeout(first);
    const timer = setInterval(update, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [active, serverOffsetMs, intervalMs]);

  return now;
}
