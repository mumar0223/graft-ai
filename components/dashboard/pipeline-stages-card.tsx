"use client";

import * as React from "react";
import Link from "next/link";
import {
  RotateCw,
  Play,
  Maximize2,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  Terminal,
  Lock,
  Layers,
  FileDiff,
} from "lucide-react";
import { usePipelineRun, useServerNow } from "@/hooks/use-pipeline-run";
import {
  PIPELINE_STAGE_DEFINITIONS,
  STAGE_BADGE_CLASS,
  STAGE_BADGE_LABEL,
  STAGE_TIME_CLASS,
  Stage5Action,
  getStageView,
} from "./pipeline-stage-parts";
import type { StageStatus } from "@/lib/automation/pipeline-stages";
import type { LastRunSummary } from "@/lib/automation/last-run";
import { PipelineCardStageRowsSkeleton } from "./pipeline-skeletons";

interface PipelineStagesCardProps {
  selectedRepo: {
    id: string;
    name: string;
    fullName: string;
    defaultBranch: string;
    language?: string | null;
  };
  fullPageViewUrl: string;
  /** Reports the run shown in this card so the repository list can update its "Last run" line. */
  onRunChange?: (repositoryId: string, run: LastRunSummary | null) => void;
}

const INSPECTOR_LABEL: Record<StageStatus, { text: string; className: string }> = {
  pending: { text: "PENDING", className: "text-muted-foreground" },
  running: { text: "EXECUTING", className: "text-crimson" },
  done: { text: "VERIFIED", className: "text-emerald-400" },
  staged: { text: "STAGED FOR REVIEW", className: "text-amber-400" },
  failed: { text: "FAILED", className: "text-rose-400" },
};

export function PipelineStagesCard({
  selectedRepo,
  fullPageViewUrl,
  onRunChange,
}: PipelineStagesCardProps) {
  const {
    run,
    loading,
    isTriggering,
    isRunning,
    serverOffsetMs,
    toast,
    dismissToast,
    trigger,
    selectedStageId,
    selectStage,
  } = usePipelineRun({ repositoryId: selectedRepo.id, repositoryName: selectedRepo.name });

  // Report the live run (or a restored one after a failed trigger) to the repository list.
  const onRunChangeRef = React.useRef(onRunChange);
  React.useEffect(() => {
    onRunChangeRef.current = onRunChange;
  }, [onRunChange]);
  const liveRunId = run?.id ?? null;
  const liveRunStatus = run?.status ?? null;
  const liveRunStartedAt = run?.startedAt ?? null;
  const liveRunTrigger = run?.triggeredBy ?? null;
  const liveRunRepoId = run?.repositoryId ?? null;
  React.useEffect(() => {
    if (loading) return;
    if (liveRunRepoId !== null && liveRunRepoId !== selectedRepo.id) return;
    const summary: LastRunSummary | null =
      liveRunId !== null && liveRunStatus && liveRunStartedAt
        ? {
            id: liveRunId,
            status: liveRunStatus,
            triggeredBy: liveRunTrigger || "MANUAL",
            startedAt: liveRunStartedAt,
          }
        : null;
    onRunChangeRef.current?.(selectedRepo.id, summary);
  }, [loading, liveRunId, liveRunStatus, liveRunStartedAt, liveRunTrigger, liveRunRepoId, selectedRepo.id]);

  const serverNow = useServerNow(isRunning, serverOffsetMs);
  const currentRunningStage = run?.stage || 0;

  const selectedStageDef =
    PIPELINE_STAGE_DEFINITIONS.find((s) => s.id === selectedStageId) || PIPELINE_STAGE_DEFINITIONS[0];
  const selectedView = getStageView(run, selectedStageDef.id, serverNow);
  const selectedToolCalls = Array.isArray(selectedView.entry?.toolCalls) ? selectedView.entry.toolCalls : [];
  const selectedLogs = Array.isArray(selectedView.entry?.logs) ? selectedView.entry.logs : [];
  const inspectorLabel = INSPECTOR_LABEL[selectedView.status];

  const headerState = isRunning
    ? { dot: "bg-crimson animate-ping", text: "text-crimson", label: "Running Inngest Workflow" }
    : run?.status === "COMPLETED"
    ? { dot: "bg-emerald-400", text: "text-emerald-400", label: "Pipeline Verified" }
    : run?.status === "STAGED"
    ? { dot: "bg-amber-400", text: "text-amber-400", label: "Verified · Staged for Review" }
    : run?.status === "FAILED"
    ? { dot: "bg-rose-400", text: "text-rose-400", label: "Pipeline Failed" }
    : { dot: "bg-muted-foreground", text: "text-muted-foreground", label: "5-Stage Modernization Pipeline" };

  return (
    <div className="sticky top-6 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 shadow-2xl space-y-5 select-none">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-border/60">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${headerState.dot}`} />
            <span className={`text-[10px] font-mono uppercase tracking-wider font-bold ${headerState.text}`}>
              {headerState.label}
            </span>
          </div>
          <p className="text-xs font-bold text-foreground font-mono truncate max-w-[220px]">
            {selectedRepo?.fullName || "Selected Repository"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={fullPageViewUrl}
            className="p-1.5 rounded-lg border border-border/70 bg-secondary/60 text-muted-foreground hover:text-foreground hover:border-crimson/50 transition-colors"
            title="Open Full Pipeline Page"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => void trigger()}
            disabled={isRunning || isTriggering}
            className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-crimson bg-crimson text-white text-[11px] font-bold shadow-crimson-glow hover:bg-crimson/90 transition-all disabled:opacity-50"
          >
            {isRunning || isTriggering ? (
              <>
                <RotateCw className="h-3.5 w-3.5 animate-spin" />
                <span>Sweeping...</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Run Sweep</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Completion / Error Toast Banner */}
      {toast && (
        <div
          className={`rounded-xl p-3 text-xs font-mono flex items-center justify-between gap-3 shadow-lg transition-all ${
            toast.type === "SUCCESS"
              ? "border border-emerald-500/40 bg-emerald-950/40 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
              : "border border-red-500/40 bg-red-950/40 text-red-300 shadow-[0_0_15px_rgba(239,68,68,0.2)]"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {toast.type === "SUCCESS" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
            )}
            <span className="truncate">{toast.message}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {toast.actionUrl && (
              <Link
                href={toast.actionUrl}
                className="px-2.5 py-1 rounded-md bg-emerald-500 text-white font-bold text-[11px] hover:bg-emerald-600 transition-all shadow-sm"
              >
                {toast.actionLabel || "Review Diffs →"}
              </Link>
            )}
            <button
              type="button"
              onClick={dismissToast}
              className="text-zinc-500 hover:text-white transition-colors"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Loading skeleton until the server confirms this repo's run (or that it has none) */}
      {!run && loading ? (
        <PipelineCardStageRowsSkeleton />
      ) : !run ? (
        <div className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-8 text-center space-y-3">
          <Layers className="h-8 w-8 text-muted-foreground mx-auto" />
          <div className="space-y-1">
            <h4 className="text-xs font-bold text-foreground font-mono">No Modernization Runs Found</h4>
            <p className="text-[11px] text-muted-foreground font-sans leading-relaxed max-w-xs mx-auto">
              No previous AST runs recorded for this repository. Trigger a sweep to execute the real 5-stage Inngest pipeline.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void trigger()}
            disabled={isTriggering}
            className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-crimson bg-crimson text-white text-xs font-bold shadow-crimson-glow hover:bg-crimson/90 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Run Pipeline Manually Once</span>
          </button>
        </div>
      ) : (
        <>
          {/* 5 Stages List */}
          <div className="space-y-2">
            {PIPELINE_STAGE_DEFINITIONS.map((stage) => {
              const view = getStageView(run, stage.id, serverNow);
              const isSelected = selectedStageId === stage.id;
              const isLocked = isRunning && view.status === "pending" && currentRunningStage < stage.id;

              return (
                <div
                  key={stage.id}
                  onClick={() => {
                    if (isLocked) return;
                    selectStage(stage.id);
                  }}
                  className={`rounded-xl border p-2.5 transition-all flex items-center justify-between gap-3 ${
                    isLocked
                      ? "opacity-40 cursor-not-allowed border-border/40 bg-secondary/20"
                      : isSelected
                      ? "cursor-pointer border-crimson/70 bg-crimson/15 shadow-crimson-glow"
                      : "cursor-pointer border-border/70 bg-secondary/40 hover:border-crimson/40 hover:bg-secondary/60"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`h-7 w-7 rounded-lg border flex items-center justify-center shrink-0 text-xs font-mono font-bold ${
                        view.status === "running"
                          ? "border-crimson bg-crimson/20 text-crimson animate-pulse"
                          : view.status === "done"
                          ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-400"
                          : view.status === "staged"
                          ? "border-amber-500/40 bg-amber-950/30 text-amber-400"
                          : view.status === "failed"
                          ? "border-rose-500/40 bg-rose-950/30 text-rose-400"
                          : isSelected
                          ? "border-crimson/40 bg-secondary/80 text-crimson"
                          : "border-border/60 bg-secondary/50 text-muted-foreground"
                      }`}
                    >
                      {view.status === "running" ? (
                        <RotateCw className="h-3.5 w-3.5 animate-spin" />
                      ) : view.status === "done" ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : view.status === "staged" ? (
                        <FileDiff className="h-3.5 w-3.5" />
                      ) : view.status === "failed" ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : isLocked ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        stage.id
                      )}
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <h5 className="text-xs font-bold text-foreground font-mono truncate">{stage.name}</h5>
                      <p className="text-[10px] text-muted-foreground truncate">{stage.subtitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {view.timeLabel && (
                      <span className={`text-[10px] font-mono ${STAGE_TIME_CLASS[view.status]}`}>
                        {view.timeLabel}
                      </span>
                    )}
                    {stage.id === 5 && (
                      <Stage5Action
                        status={view.status}
                        entry={view.entry}
                        repositoryId={selectedRepo.id}
                        runId={run.id || undefined}
                      />
                    )}
                    <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full ${STAGE_BADGE_CLASS[view.status]}`}>
                      {STAGE_BADGE_LABEL[view.status]}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Stage Detail Inspector */}
          <div className="rounded-xl border border-border/70 bg-secondary/40 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Cpu className="h-3.5 w-3.5 text-crimson shrink-0" />
                <span className="text-[11px] font-mono font-bold text-foreground truncate">
                  Stage {selectedStageDef.id}: {selectedStageDef.name}
                </span>
              </div>
              <span className={`text-[10px] font-mono font-bold shrink-0 ${inspectorLabel.className}`}>
                {inspectorLabel.text}
              </span>
            </div>

            {/* AI Agent Tool Calls */}
            <div className="space-y-1">
              <span className="text-[9.5px] font-mono text-muted-foreground uppercase tracking-wider block">
                AI Agent Tool Calls
              </span>
              <div className="flex flex-wrap gap-1">
                {selectedToolCalls.length === 0 ? (
                  <span className="text-[10px] font-mono text-muted-foreground/70">
                    {selectedView.status === "running" ? "Waiting for first tool call" : "Pending execution"}
                  </span>
                ) : (
                  selectedToolCalls.map((tool) => (
                    <span
                      key={tool}
                      className="px-2 py-0.5 rounded-md border border-border/70 bg-card/75 text-[9.5px] font-mono text-foreground"
                    >
                      {tool}
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Real-time Terminal Execution Logs */}
            <div className="space-y-1 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[9.5px] font-mono text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <Terminal className="h-3 w-3 text-muted-foreground" />
                  <span>Real Terminal Execution Logs</span>
                </span>
                <span className="text-[9.5px] font-mono text-muted-foreground/70">
                  {selectedView.status === "running" ? "Streaming..." : "Stored"}
                </span>
              </div>
              <div className="p-2 rounded-lg border border-border/70 bg-background/80 text-[10px] font-mono text-foreground space-y-1 max-h-28 overflow-y-auto custom-scrollbar">
                {selectedLogs.length > 0 ? (
                  selectedLogs.map((log, i) => (
                    <div key={i} className="leading-relaxed break-words [overflow-wrap:anywhere]">
                      {log}
                    </div>
                  ))
                ) : (
                  <div className="text-muted-foreground italic">No logs recorded for this stage yet.</div>
                )}
              </div>
            </div>

            {/* Stage 5 review action */}
            {selectedStageDef.id === 5 && (
              <Stage5Action
                status={selectedView.status}
                entry={selectedView.entry}
                repositoryId={selectedRepo.id}
                runId={run.id || undefined}
                size="lg"
              />
            )}

            {/* Subpage Link Footer */}
            <div className="pt-1">
              <Link
                href={fullPageViewUrl}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-border/70 bg-card/75 text-[11px] font-mono font-bold text-muted-foreground hover:text-foreground hover:border-crimson/50 transition-colors"
              >
                <span>View Fullscreen Pipeline Page</span>
                <Maximize2 className="h-3 w-3 text-crimson" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
