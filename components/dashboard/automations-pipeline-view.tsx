"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  RotateCw,
  Play,
  CheckCircle2,
  AlertTriangle,
  FolderGit2,
  Layers,
  Terminal,
  ExternalLink,
  GitBranch,
  Lock,
  FileDiff,
} from "lucide-react";
import { snapshotToLastRun, usePipelineRun, useServerNow } from "@/hooks/use-pipeline-run";
import {
  PIPELINE_STAGE_DEFINITIONS,
  STAGE_BADGE_CLASS,
  STAGE_BADGE_LABEL,
  STAGE_TIME_CLASS,
  Stage5Action,
  getStageView,
} from "./pipeline-stage-parts";
import { PipelineFullGridSkeleton } from "./pipeline-skeletons";
import { LastRunLine } from "./last-run-line";
import { pickNewerRun, type LastRunSummary } from "@/lib/automation/last-run";

interface AutomationsPipelineViewProps {
  repository: {
    id: string;
    name: string;
    fullName: string;
    defaultBranch: string;
    language?: string | null;
  };
  initialJobId?: string;
  /** The repository's newest run at render time, or null when it has never run. */
  initialLastRun: LastRunSummary | null;
  /** Server clock at render time, for hydration-safe relative times. */
  serverNowMs: number;
}

const STATUS_TEXT_CLASS = {
  pending: "text-muted-foreground",
  running: "text-crimson",
  done: "text-emerald-400",
  staged: "text-amber-400",
  failed: "text-rose-400",
} as const;

export function AutomationsPipelineView({
  repository,
  initialJobId,
  initialLastRun,
  serverNowMs,
}: AutomationsPipelineViewProps) {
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
  } = usePipelineRun({
    repositoryId: repository.id,
    repositoryName: repository.name,
    initialJobId,
  });

  const serverNow = useServerNow(isRunning, serverOffsetMs);
  const currentRunningStage = run?.stage || 0;

  // The newest run wins: an older run opened with ?job= never replaces it, while a
  // sweep started on this page shows up immediately.
  const lastRun = pickNewerRun(
    initialLastRun,
    run && run.repositoryId === repository.id ? snapshotToLastRun(run) : null
  );

  const selectedStageDef =
    PIPELINE_STAGE_DEFINITIONS.find((s) => s.id === selectedStageId) || PIPELINE_STAGE_DEFINITIONS[0];
  const selectedView = getStageView(run, selectedStageDef.id, serverNow);
  const selectedToolCalls = Array.isArray(selectedView.entry?.toolCalls) ? selectedView.entry.toolCalls : [];
  const selectedLogs = Array.isArray(selectedView.entry?.logs) ? selectedView.entry.logs : [];

  const runBadge = isRunning
    ? { className: "bg-crimson/20 text-crimson border-crimson/40 animate-pulse", label: "Inngest Pipeline Executing" }
    : run?.status === "COMPLETED"
    ? { className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30", label: "Modernization Verified · PR Opened" }
    : run?.status === "STAGED"
    ? { className: "bg-amber-500/10 text-amber-400 border-amber-500/30", label: "Verified · Staged for Review" }
    : run?.status === "FAILED"
    ? { className: "bg-rose-500/10 text-rose-400 border-rose-500/30", label: "Pipeline Failed" }
    : { className: "bg-secondary text-muted-foreground border-border/60", label: "Pipeline Ready" };

  const stage4Attempts =
    selectedStageDef.id === 4 && typeof selectedView.entry?.attempts === "number"
      ? `${selectedView.entry.attempts} / ${selectedView.entry.maxAttempts ?? 3}`
      : null;

  return (
    <div className="flex-1 w-full overflow-y-auto px-6 lg:px-10 py-8 select-none bg-transparent">
      <div className="w-full max-w-7xl mx-auto space-y-6">
        {/* Top Header & Back Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1">
            <Link
              href="/dashboard/automations"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Automations</span>
            </Link>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-crimson shadow-crimson-glow" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-crimson">
                Pipeline Cockpit
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground font-mono">
              Autonomous Modernization Pipeline Cockpit
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground font-sans">
              Autonomous AST deprecation sweep, AI Agents tool calling, and sandbox verification.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void trigger()}
              disabled={isRunning || isTriggering}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-crimson bg-crimson px-4 py-2.5 text-xs font-bold text-white shadow-crimson-glow transition-all hover:bg-crimson/90 disabled:opacity-50"
            >
              {isRunning || isTriggering ? (
                <>
                  <RotateCw className="h-4 w-4 animate-spin" />
                  <span>Sweeping Pipeline...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>Run Live Pipeline Sweep</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Completion / Error Toast Banner */}
        {toast && (
          <div
            className={`rounded-2xl p-4 text-xs font-mono flex items-center justify-between gap-3 shadow-lg transition-all ${
              toast.type === "SUCCESS"
                ? "border border-emerald-500/40 bg-emerald-950/40 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.2)]"
                : "border border-red-500/40 bg-red-950/40 text-red-300 shadow-[0_0_20px_rgba(239,68,68,0.2)]"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toast.type === "SUCCESS" ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-red-400 shrink-0" />
              )}
              <span className="font-semibold text-sm">{toast.message}</span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {toast.actionUrl && (
                <Link
                  href={toast.actionUrl}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-white font-bold text-xs hover:bg-emerald-600 transition-all shadow-md"
                >
                  {toast.actionLabel || "Review Staged Diffs →"}
                </Link>
              )}
              <button
                type="button"
                onClick={dismissToast}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Repository Identity Card */}
        <div className="p-4 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-crimson/40 bg-crimson/15 text-crimson flex items-center justify-center shrink-0">
              <FolderGit2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground font-mono">{repository.fullName}</h2>
              <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
                <span className="flex items-center gap-1">
                  <GitBranch className="h-3 w-3 text-muted-foreground" />
                  {repository.defaultBranch}
                </span>
                <span>•</span>
                <span>{repository.language || "TypeScript"}</span>
              </div>
              {lastRun && (
                <LastRunLine
                  run={lastRun}
                  repositoryId={repository.id}
                  serverNowMs={serverNowMs}
                  className="pt-1"
                />
              )}
            </div>
          </div>

          <span className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${runBadge.className}`}>
            {runBadge.label}
          </span>
        </div>

        {/* Loading skeleton until the server confirms this repo's run (or that it has none) */}
        {!run && loading ? (
          <PipelineFullGridSkeleton />
        ) : !run ? (
          <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-12 text-center space-y-4 shadow-xl">
            <Layers className="h-10 w-10 text-muted-foreground mx-auto" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-foreground font-mono">No Modernization Runs Found</h3>
              <p className="text-xs text-muted-foreground font-sans max-w-md mx-auto leading-relaxed">
                No previous AST runs found for this repository. Trigger a sweep to execute the real 5-stage Inngest durable pipeline.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void trigger()}
              disabled={isTriggering}
              className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-crimson bg-crimson text-white text-xs font-bold shadow-crimson-glow hover:bg-crimson/90 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Run Pipeline Manually Once</span>
            </button>
          </div>
        ) : (
          /* 2-COLUMN FULL-PAGE PIPELINE COCKPIT */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: 5 Pipeline Execution Stages */}
            <div className="lg:col-span-5 space-y-3">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground block pb-1">
                Pipeline Execution Stages
              </span>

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
                    className={`rounded-2xl border p-4 transition-all flex items-center justify-between gap-3 ${
                      isLocked
                        ? "opacity-40 cursor-not-allowed border-border/40 bg-secondary/20"
                        : isSelected
                        ? "cursor-pointer border-crimson/70 bg-crimson/15 shadow-crimson-glow"
                        : "cursor-pointer border-border/70 bg-card/75 hover:border-crimson/40 hover:bg-card/90"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 text-xs font-mono font-bold ${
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
                          <RotateCw className="h-4 w-4 animate-spin" />
                        ) : view.status === "done" ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : view.status === "staged" ? (
                          <FileDiff className="h-4 w-4" />
                        ) : view.status === "failed" ? (
                          <AlertTriangle className="h-4 w-4" />
                        ) : isLocked ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : (
                          stage.id
                        )}
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <span className="text-[10px] font-mono text-muted-foreground uppercase">
                          Stage {stage.id}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-foreground font-mono truncate">
                          {stage.name}
                        </h4>
                        <p className="text-[11px] text-muted-foreground truncate">{stage.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className={`text-[9.5px] font-mono uppercase px-2 py-0.5 rounded-full ${STAGE_BADGE_CLASS[view.status]}`}>
                        {STAGE_BADGE_LABEL[view.status]}
                      </span>
                      {view.timeLabel && (
                        <span className={`text-[10px] font-mono ${STAGE_TIME_CLASS[view.status]}`}>
                          {view.timeLabel}
                        </span>
                      )}
                      {stage.id === 5 && (
                        <Stage5Action
                          status={view.status}
                          entry={view.entry}
                          repositoryId={repository.id}
                          runId={run.id || undefined}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right: Deep Stage Diagnostics, Tool Calls & Real Terminal Logs */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 shadow-2xl space-y-6">
                {/* Stage Header */}
                <div className="space-y-1 border-b border-border/60 pb-4">
                  <span className="text-[10.5px] font-mono uppercase tracking-wider text-crimson font-bold">
                    Deep Stage Diagnostics
                  </span>
                  <h3 className="text-lg font-black text-foreground font-mono">
                    Stage {selectedStageDef.id}: {selectedStageDef.name}
                  </h3>
                  <p className="text-xs text-muted-foreground">{selectedStageDef.details}</p>
                </div>

                {/* 3 Metrics Cards (real stage data only) */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-border/60 bg-secondary/50 p-3 space-y-1">
                    <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                      Stage Duration
                    </span>
                    <p className={`text-base font-bold font-mono ${selectedView.status === "running" ? "text-crimson" : "text-foreground"}`}>
                      {selectedView.timeLabel || "—"}
                    </p>
                  </div>

                  <div className="rounded-xl border border-border/60 bg-secondary/50 p-3 space-y-1">
                    <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                      Stage Status
                    </span>
                    <p className={`text-base font-bold font-mono ${STATUS_TEXT_CLASS[selectedView.status]}`}>
                      {STAGE_BADGE_LABEL[selectedView.status]}
                    </p>
                  </div>

                  <div className="rounded-xl border border-border/60 bg-secondary/50 p-3 space-y-1">
                    <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                      {stage4Attempts ? "Verify Attempts" : "Tool Calls"}
                    </span>
                    <p className="text-base font-bold text-sky-400 font-mono">
                      {stage4Attempts ?? selectedToolCalls.length}
                      {stage4Attempts && selectedView.entry?.verificationMode && (
                        <span className="ml-1.5 text-[10px] font-normal text-muted-foreground">
                          {selectedView.entry.verificationMode === "e2b" ? "E2B" : "Static AST"}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* AI Agent Tool Calls */}
                <div className="space-y-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground block">
                    AI Agent Tool Calls
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {selectedToolCalls.length === 0 ? (
                      <span className="text-xs font-mono text-muted-foreground/70">
                        {selectedView.status === "running" ? "Waiting for first tool call" : "Pending execution"}
                      </span>
                    ) : (
                      selectedToolCalls.map((tool) => (
                        <span
                          key={tool}
                          className="px-2.5 py-1 rounded-lg border border-border/70 bg-card/75 text-xs font-mono text-foreground shadow-sm"
                        >
                          {tool}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                {/* Real Terminal Logs */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Terminal className="h-3.5 w-3.5 text-crimson" />
                      <span>Real-Time Inngest Execution Logs</span>
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground/70">
                      {selectedView.status === "running" ? "Streaming..." : "Persisted"}
                    </span>
                  </div>

                  <div className="p-4 rounded-xl border border-border/70 bg-background/80 text-xs font-mono text-foreground space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar">
                    {selectedLogs.length > 0 ? (
                      selectedLogs.map((log, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <span className="text-crimson shrink-0">{">"}</span>
                          <span className="leading-relaxed">{log}</span>
                        </div>
                      ))
                    ) : (
                      <div className="text-muted-foreground italic">No logs recorded for this stage yet.</div>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 space-y-3">
                  {selectedStageDef.id === 5 && (
                    <Stage5Action
                      status={selectedView.status}
                      entry={selectedView.entry}
                      repositoryId={repository.id}
                      runId={run.id || undefined}
                      size="lg"
                    />
                  )}
                  <Link
                    href={`/dashboard/migration-studio?repo=${repository.id}`}
                    className={`w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-xs font-bold transition-all ${
                      selectedStageDef.id === 5 && (selectedView.status === "staged" || Boolean(selectedView.entry?.prUrl))
                        ? "border border-border/80 bg-secondary/60 text-foreground hover:border-crimson/50"
                        : "border border-crimson bg-crimson text-white shadow-crimson-glow hover:bg-crimson/90"
                    }`}
                  >
                    <span>View Synthesized Codemod Diffs</span>
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
