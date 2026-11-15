"use client";

import * as React from "react";
import Link from "next/link";
import {
  RotateCcw,
  Play,
  Maximize2,
  CheckCircle2,
  AlertTriangle,
  Cpu,
  Terminal,
  Lock,
  Layers,
} from "lucide-react";

export type PipelineStageDef = {
  id: number;
  name: string;
  subtitle: string;
  key: string;
};

const STAGE_DEFINITIONS: PipelineStageDef[] = [
  {
    id: 1,
    name: "Dependency Sentinel",
    subtitle: "Package manifest & semver drift audit",
    key: "step1",
  },
  {
    id: 2,
    name: "Deep AST Archaeologist",
    subtitle: "Traversing code AST for @deprecated symbols",
    key: "step2",
  },
  {
    id: 3,
    name: "AI Codemod Synthesizer",
    subtitle: "AI Agents system executing tool calls & diffs",
    key: "step3",
  },
  {
    id: 4,
    name: "Isolated Sandbox Verification",
    subtitle: "Isolated test & typecheck (Auto-retries 3x)",
    key: "step4",
  },
  {
    id: 5,
    name: "Autonomous PR Generation",
    subtitle: "Branch creation & verified GitHub PR synthesis",
    key: "step5",
  },
];

interface PipelineStagesCardProps {
  selectedRepo: {
    id: string;
    name: string;
    fullName: string;
    defaultBranch: string;
    language?: string | null;
  };
  fullPageViewUrl: string;
}

export function PipelineStagesCard({
  selectedRepo,
  fullPageViewUrl,
}: PipelineStagesCardProps) {
  const [scanJob, setScanJob] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [isTriggering, setIsTriggering] = React.useState(false);
  const [selectedStageId, setSelectedStageId] = React.useState<number>(1);
  const [pipelineToast, setPipelineToast] = React.useState<{
    type: "SUCCESS" | "ERROR";
    message: string;
    actionUrl?: string;
  } | null>(null);
  const userSelectedStageRef = React.useRef<boolean>(false);
  const eventSourceRef = React.useRef<EventSource | null>(null);

  // Connect via Server-Sent Events (SSE) Stream - Zero polling intervals
  const connectSse = React.useCallback((targetJobId?: string) => {
    if (!selectedRepo?.id) return;
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    const url = targetJobId
      ? `/api/modernize/stream?repositoryId=${selectedRepo.id}&scanJobId=${targetJobId}`
      : `/api/modernize/stream?repositoryId=${selectedRepo.id}`;

    try {
      const es = new EventSource(url);
      eventSourceRef.current = es;

      es.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setScanJob(data.scanJob || null);
          if (data.scanJob) {
            if (!userSelectedStageRef.current && data.scanJob.stage) {
              setSelectedStageId(data.scanJob.stage);
            }
          }
        } catch {
          // ignore parse error
        } finally {
          setLoading(false);
        }
      };

      es.addEventListener("done", (event: any) => {
        try {
          const data = JSON.parse(event.data);
          const job = data.scanJob || null;
          setScanJob(job);

          if (job?.status === "COMPLETED") {
            setPipelineToast({
              type: "SUCCESS",
              message: "All 5 stages completed! Exit Code 0 in Cloud Micro-VM.",
              actionUrl: `/dashboard/migration-studio/review?repo=${selectedRepo.id}${job.id ? `&job=${job.id}` : ""}`,
            });
            window.dispatchEvent(new CustomEvent("graft:fetch-notifications"));
          } else if (job?.status === "FAILED") {
            setPipelineToast({
              type: "ERROR",
              message: job.summary || job.error || "Pipeline sweep failed.",
            });
            window.dispatchEvent(new CustomEvent("graft:fetch-notifications"));
          }
        } catch {
          // ignore
        } finally {
          setLoading(false);
        }
      });

      es.onerror = () => {
        setLoading(false);
      };
    } catch {
      setLoading(false);
    }
  }, [selectedRepo?.id]);

  React.useEffect(() => {
    if (!selectedRepo?.id) return;

    // Immediately isolate repository state: wipe previous repo's data
    setScanJob(null);
    userSelectedStageRef.current = false;
    setSelectedStageId(1);
    setLoading(true);
    connectSse();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [selectedRepo?.id, connectSse]);

  // Handle Trigger Sweep (Immediate real-time feedback, trigger Inngest workflow)
  const handleTriggerSweep = async () => {
    setIsTriggering(true);
    setPipelineToast(null);
    userSelectedStageRef.current = false;
    // Instant authentic feedback: wipe previous run logs locally
    setScanJob({
      status: "RUNNING",
      stage: 1,
      currentStageName: "Dependency Sentinel",
      stageLogs: {
        step1: {
          logs: [
            `[DependencySentinel] Starting fresh modernization sweep for ${selectedRepo.name}...`,
            `[DependencySentinel] Connecting Inngest event loop and auditing package manifests...`,
          ],
          toolCalls: ["read_package_manifest"],
          status: "running",
        },
      },
      toolCalls: ["read_package_manifest"],
    });
    setSelectedStageId(1);
    activeStageStartRef.current = Date.now();
    setActiveStageElapsed(0);

    try {
      const res = await fetch("/api/modernize/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryId: selectedRepo.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setScanJob(null);
        setPipelineToast({
          type: "ERROR",
          message:
            data?.error ||
            "Background pipeline worker is offline. Please try again later.",
        });
        return;
      }
      if (data?.scanJobId) {
        connectSse(data.scanJobId);
      }
    } catch {
      setScanJob(null);
      setPipelineToast({
        type: "ERROR",
        message: "Unable to trigger modernization sweep right now.",
      });
    } finally {
      setIsTriggering(false);
    }
  };

  const isJobRunning = scanJob?.status === "RUNNING";
  const currentRunningStage = scanJob?.stage || 0;
  const stageLogsData = scanJob?.stageLogs || {};

  // Live ticking timer for currently active running stage
  const [activeStageElapsed, setActiveStageElapsed] = React.useState<number>(0);
  const activeStageStartRef = React.useRef<number>(Date.now());
  const prevRunningStageRef = React.useRef<number>(0);

  React.useEffect(() => {
    if (!isJobRunning) {
      setActiveStageElapsed(0);
      return;
    }

    if (prevRunningStageRef.current !== currentRunningStage) {
      prevRunningStageRef.current = currentRunningStage;
      activeStageStartRef.current = Date.now();
      setActiveStageElapsed(0);
    }

    const timer = setInterval(() => {
      const seconds = (Date.now() - activeStageStartRef.current) / 1000;
      setActiveStageElapsed(Number(seconds.toFixed(1)));
    }, 100);

    return () => clearInterval(timer);
  }, [isJobRunning, currentRunningStage]);

  // Selected stage info
  const selectedStageDef =
    STAGE_DEFINITIONS.find((s) => s.id === selectedStageId) || STAGE_DEFINITIONS[0];
  const selectedStageRunData = stageLogsData[selectedStageDef.key];

  return (
    <div className="sticky top-6 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 shadow-2xl space-y-5 select-none">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-border/60">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                isJobRunning
                  ? "bg-crimson animate-ping"
                  : scanJob?.status === "COMPLETED"
                  ? "bg-emerald-400"
                  : "bg-muted-foreground"
              }`}
            />
            <span
              className={`text-[10px] font-mono uppercase tracking-wider font-bold ${
                isJobRunning
                  ? "text-crimson"
                  : scanJob?.status === "COMPLETED"
                  ? "text-emerald-400"
                  : "text-muted-foreground"
              }`}
            >
              {isJobRunning
                ? "Running Inngest Workflow"
                : scanJob?.status === "COMPLETED"
                ? "Pipeline Verified"
                : "5-Stage Modernization Pipeline"}
            </span>
          </div>
          <p className="text-xs font-bold text-foreground font-mono truncate max-w-[220px]">
            {selectedRepo?.fullName || "Selected Repository"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Button to Dedicated Pipeline Full Subpage */}
          <Link
            href={fullPageViewUrl}
            className="p-1.5 rounded-lg border border-border/70 bg-secondary/60 text-muted-foreground hover:text-foreground hover:border-crimson/50 transition-colors"
            title="Open Full Pipeline Page"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </Link>

          {/* Trigger Sweep Button */}
          <button
            type="button"
            onClick={handleTriggerSweep}
            disabled={isJobRunning || isTriggering}
            className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-crimson bg-crimson text-white text-[11px] font-bold shadow-crimson-glow hover:bg-crimson/90 transition-all disabled:opacity-50"
          >
            {isJobRunning || isTriggering ? (
              <>
                <RotateCcw className="h-3.5 w-3.5 animate-spin" />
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
      {pipelineToast && (
        <div
          className={`rounded-xl p-3 text-xs font-mono flex items-center justify-between gap-3 shadow-lg transition-all ${
            pipelineToast.type === "SUCCESS"
              ? "border border-emerald-500/40 bg-emerald-950/40 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
              : "border border-red-500/40 bg-red-950/40 text-red-300 shadow-[0_0_15px_rgba(239,68,68,0.2)]"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {pipelineToast.type === "SUCCESS" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
            )}
            <span className="truncate">{pipelineToast.message}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {pipelineToast.actionUrl && (
              <Link
                href={pipelineToast.actionUrl}
                className="px-2.5 py-1 rounded-md bg-emerald-500 text-white font-bold text-[11px] hover:bg-emerald-600 transition-all shadow-sm"
              >
                Review Diffs →
              </Link>
            )}
            <button
              type="button"
              onClick={() => setPipelineToast(null)}
              className="text-zinc-500 hover:text-white transition-colors"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Real Data Empty State Check */}
      {!scanJob && !isJobRunning ? (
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
            onClick={handleTriggerSweep}
            className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-crimson bg-crimson text-white text-xs font-bold shadow-crimson-glow hover:bg-crimson/90"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Run Pipeline Manually Once</span>
          </button>
        </div>
      ) : (
        <>
          {/* 5 Stages List */}
          <div className="space-y-2">
            {STAGE_DEFINITIONS.map((stage) => {
              const isSelected = selectedStageId === stage.id;
              const isStageActive = isJobRunning && currentRunningStage === stage.id;
              const isStageCompleted =
                (scanJob?.status === "COMPLETED" && currentRunningStage >= stage.id) ||
                (isJobRunning && currentRunningStage > stage.id);
              const isLocked = isJobRunning && currentRunningStage < stage.id;

              return (
                <div
                  key={stage.id}
                  onClick={() => {
                    // Disabled when job is running and stage hasn't been reached yet
                    if (isLocked) return;
                    userSelectedStageRef.current = true;
                    setSelectedStageId(stage.id);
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
                        isStageActive
                          ? "border-crimson bg-crimson/20 text-crimson animate-pulse"
                          : isStageCompleted
                          ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-400"
                          : isLocked
                          ? "border-border/60 bg-secondary/30 text-muted-foreground"
                          : isSelected
                          ? "border-crimson/40 bg-secondary/80 text-crimson"
                          : "border-border/60 bg-secondary/50 text-muted-foreground"
                      }`}
                    >
                      {isStageActive ? (
                        <RotateCcw className="h-3.5 w-3.5 animate-spin" />
                      ) : isStageCompleted ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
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
                    {isStageActive ? (
                      <span className="text-[10px] font-mono font-bold text-crimson animate-pulse">
                        {activeStageElapsed}s
                      </span>
                    ) : isStageCompleted && stageLogsData[stage.key]?.duration ? (
                      <span className="text-[10px] font-mono text-muted-foreground">
                        {stageLogsData[stage.key].duration}
                      </span>
                    ) : null}
                    <span
                      className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded-full ${
                        isStageActive
                          ? "bg-crimson/20 text-crimson border border-crimson/40 font-bold"
                          : isStageCompleted
                          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                          : "bg-secondary text-muted-foreground border border-border/50"
                      }`}
                    >
                      {isStageActive ? "RUNNING" : isStageCompleted ? "DONE" : "PENDING"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected Stage Detail Inspector */}
          <div className="rounded-xl border border-border/70 bg-secondary/40 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5 text-crimson" />
                <span className="text-[11px] font-mono font-bold text-foreground">
                  Stage {selectedStageDef.id}: {selectedStageDef.name}
                </span>
              </div>
              <span className="text-[10px] font-mono text-emerald-400 font-bold">
                {isJobRunning && currentRunningStage === selectedStageDef.id
                  ? "EXECUTING"
                  : selectedStageRunData?.status === "completed"
                  ? "VERIFIED"
                  : "READY"}
              </span>
            </div>

            {/* AI Agent Tool Calls */}
            <div className="space-y-1">
              <span className="text-[9.5px] font-mono text-muted-foreground uppercase tracking-wider block">
                AI Agent Tool Calls
              </span>
              <div className="flex flex-wrap gap-1">
                {(selectedStageRunData?.toolCalls || scanJob?.toolCalls || []).length === 0 ? (
                  <span className="text-[10px] font-mono text-muted-foreground/70">Pending execution</span>
                ) : (
                  (selectedStageRunData?.toolCalls || scanJob?.toolCalls || []).map((tool: string) => (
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
                  {isJobRunning ? "Streaming..." : "Stored"}
                </span>
              </div>
              <div className="p-2 rounded-lg border border-border/70 bg-background/80 text-[10px] font-mono text-foreground space-y-1 max-h-28 overflow-y-auto custom-scrollbar">
                {selectedStageRunData?.logs && selectedStageRunData.logs.length > 0 ? (
                  selectedStageRunData.logs.map((log: string, i: number) => (
                    <div key={i} className="truncate">
                      {log}
                    </div>
                  ))
                ) : (
                  <div className="text-muted-foreground italic">No logs recorded for this stage yet.</div>
                )}
              </div>
            </div>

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
