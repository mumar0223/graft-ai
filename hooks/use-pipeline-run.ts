"use client";

import * as React from "react";
import {
  isActiveRunStatus,
  isTerminalRunStatus,
} from "@/lib/automation/pipeline-stages";

export interface PipelineRunSnapshot {
  id: string;
  repositoryId: string;
  status: string;
  stage: number;
  currentStageName: string | null;
  stageLogs: unknown;
  toolCalls: unknown;
  summary: string | null;
  error: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface PipelineToast {
  type: "SUCCESS" | "ERROR";
  message: string;
  actionUrl?: string;
  actionLabel?: string;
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

function clampStage(stage: number | null | undefined): number {
  return Math.min(Math.max(Number(stage) || 1, 1), 5);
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
  const [run, setRun] = React.useState<PipelineRunSnapshot | null>(null);
  const [loadedRepoId, setLoadedRepoId] = React.useState<string | null>(null);
  const [isTriggering, setIsTriggering] = React.useState(false);
  const [toastState, setToastState] = React.useState<{ repoId: string; toast: PipelineToast } | null>(null);
  const [serverOffsetMs, setServerOffsetMs] = React.useState(0);
  // A user-picked stage stays selected until the user picks another or starts a new run.
  const [userSelectedStage, setUserSelectedStage] = React.useState<{ repoId: string; stageId: number } | null>(null);

  const runRef = React.useRef<PipelineRunSnapshot | null>(null);
  const eventSourceRef = React.useRef<EventSource | null>(null);
  const connectionSeqRef = React.useRef(0);
  const expectedJobIdRef = React.useRef<string | null>(initialJobId ?? null);
  const watchedRunningIdsRef = React.useRef<Set<string>>(new Set());
  const repositoryIdRef = React.useRef(repositoryId);
  const serverOffsetRef = React.useRef(0);
  const mountedRef = React.useRef(true);

  const applyRun = React.useCallback((next: PipelineRunSnapshot | null, forRepoId: string) => {
    runRef.current = next;
    setRun(next);
    setLoadedRepoId(forRepoId);
  }, []);

  const closeStream = React.useCallback(() => {
    connectionSeqRef.current += 1;
    eventSourceRef.current?.close();
    eventSourceRef.current = null;
  }, []);

  const connect = React.useCallback(
    (jobId?: string) => {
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
        applyRun(job, forRepoId);
      };

      es.addEventListener("done", (event: MessageEvent<string>) => {
        // Close on done so the browser does not reconnect and replay this finished run.
        es.close();
        if (eventSourceRef.current === es) eventSourceRef.current = null;

        const job = accept(event.data);
        if (job === undefined) return;
        applyRun(job, forRepoId);

        if (!job || !watchedRunningIdsRef.current.has(job.id) || !isTerminalRunStatus(job.status)) {
          return;
        }
        watchedRunningIdsRef.current.delete(job.id);
        const reviewUrl = `/dashboard/migration-studio/review?repo=${job.repositoryId}&job=${job.id}`;
        const toast: PipelineToast =
          job.status === "COMPLETED"
            ? {
                type: "SUCCESS",
                message: "All 5 stages completed and the pull request was opened.",
                actionUrl: reviewUrl,
                actionLabel: "Review Diffs →",
              }
            : job.status === "STAGED"
            ? {
                type: "SUCCESS",
                message: "Verified and staged for review. Nothing was pushed to GitHub.",
                actionUrl: reviewUrl,
                actionLabel: "See Code Diff →",
              }
            : { type: "ERROR", message: job.summary || job.error || "Pipeline sweep failed." };
        setToastState({ repoId: forRepoId, toast });
        window.dispatchEvent(new CustomEvent("graft:fetch-notifications"));
      });

      es.onerror = () => {
        if (seq === connectionSeqRef.current && repositoryIdRef.current === forRepoId) {
          setLoadedRepoId(forRepoId);
        }
      };
    },
    [repositoryId, applyRun, closeStream]
  );

  React.useEffect(() => {
    mountedRef.current = true;
    repositoryIdRef.current = repositoryId;
    expectedJobIdRef.current = initialJobId ?? null;
    connect(initialJobId);

    return () => {
      mountedRef.current = false;
      closeStream();
    };
  }, [repositoryId, initialJobId, connect, closeStream]);

  const trigger = React.useCallback(async () => {
    if (isTriggering) return;
    const repoAtClick = repositoryId;
    const previousRun = runRef.current;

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
        toolCalls: [],
        summary: null,
        error: null,
        startedAt,
        completedAt: null,
      },
      repoAtClick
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
        applyRun(previousRun, repoAtClick);
        setToastState({
          repoId: repoAtClick,
          toast: {
            type: "ERROR",
            message: data.error || "Background pipeline worker is offline. Please try again later.",
          },
        });
        return;
      }
      expectedJobIdRef.current = data.scanJobId;
      watchedRunningIdsRef.current.add(data.scanJobId);
      connect(data.scanJobId);
    } catch {
      if (!mountedRef.current || repositoryIdRef.current !== repoAtClick) return;
      applyRun(previousRun, repoAtClick);
      setToastState({
        repoId: repoAtClick,
        toast: { type: "ERROR", message: "Unable to trigger modernization sweep right now." },
      });
    } finally {
      if (mountedRef.current) setIsTriggering(false);
    }
  }, [isTriggering, repositoryId, repositoryName, closeStream, applyRun, connect]);

  const selectStage = React.useCallback(
    (stageId: number) => setUserSelectedStage({ repoId: repositoryId, stageId }),
    [repositoryId]
  );

  const dismissToast = React.useCallback(() => setToastState(null), []);

  // Everything below is derived for the repository on screen.
  const visibleRun = run && run.repositoryId === repositoryId ? run : null;
  const selectedStageId =
    userSelectedStage && userSelectedStage.repoId === repositoryId
      ? userSelectedStage.stageId
      : clampStage(visibleRun?.stage);

  return {
    run: visibleRun,
    loading: loadedRepoId !== repositoryId,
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
