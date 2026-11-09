"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  RotateCcw,
  Play,
  CheckCircle2,
  AlertTriangle,
  FolderGit2,
  Cpu,
  Layers,
  Terminal,
  ExternalLink,
  GitBranch,
  Lock,
} from "lucide-react";

export type PipelineStageDef = {
  id: number;
  name: string;
  subtitle: string;
  key: string;
  details: string;
};

const STAGE_DEFINITIONS: PipelineStageDef[] = [
  {
    id: 1,
    name: "Dependency Sentinel",
    subtitle: "Package manifest & semver drift audit",
    key: "step1",
    details: "Scans package.json and lockfile to detect drifted dependencies and breaking major changes.",
  },
  {
    id: 2,
    name: "Deep AST Archaeologist",
    subtitle: "Traversing code AST for @deprecated symbols",
    key: "step2",
    details: "Performs deep Babel/TypeScript AST static analysis to spot deprecated APIs and runtime risks.",
  },
  {
    id: 3,
    name: "AI Codemod Synthesizer",
    subtitle: "AI Agents system executing tool calls & diffs",
    key: "step3",
    details: "Autonomous AI Agents invoke tools to author modern replacement patches preserving business invariants.",
  },
  {
    id: 4,
    name: "Isolated Sandbox Verification",
    subtitle: "Isolated test & typecheck (Auto-retries 3x)",
    key: "step4",
    details: "Simulates isolated Docker test runner with 3x auto-retry policy. Halts and alerts if all 3 fail.",
  },
  {
    id: 5,
    name: "Autonomous PR Generation",
    subtitle: "Branch creation & verified GitHub PR synthesis",
    key: "step5",
    details: "Pushes verified modernization branch to GitHub and formats complete PR summary with test receipts.",
  },
];

interface AutomationsPipelineViewProps {
  repository: {
    id: string;
    name: string;
    fullName: string;
    defaultBranch: string;
    language?: string | null;
  };
}

export function AutomationsPipelineView({
  repository,
}: AutomationsPipelineViewProps) {
  const [scanJob, setScanJob] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [isTriggering, setIsTriggering] = React.useState(false);
  const [selectedStageId, setSelectedStageId] = React.useState<number>(1);
  const userSelectedStageRef = React.useRef<boolean>(false);

  // Connect via Server-Sent Events (SSE) Stream - Zero polling intervals
  React.useEffect(() => {
    if (!repository?.id) return;

    userSelectedStageRef.current = false;
    setSelectedStageId(1);
    setLoading(true);
    let eventSource: EventSource | null = null;

    try {
      eventSource = new EventSource(`/api/modernize/stream?repositoryId=${repository.id}`);

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.scanJob) {
            setScanJob(data.scanJob);
            if (!userSelectedStageRef.current) {
              if (data.scanJob.status === "RUNNING" && data.scanJob.stage) {
                setSelectedStageId(data.scanJob.stage);
              }
            }
          }
        } catch {
          // ignore
        } finally {
          setLoading(false);
        }
      };

      eventSource.addEventListener("done", (event: any) => {
        try {
          const data = JSON.parse(event.data);
          if (data.scanJob) {
            setScanJob(data.scanJob);
          }
        } catch {
          // ignore
        } finally {
          setLoading(false);
        }
      });

      eventSource.onerror = () => {
        setLoading(false);
      };
    } catch {
      setLoading(false);
    }

    return () => {
      if (eventSource) {
        eventSource.close();
      }
    };
  }, [repository?.id]);

  // Handle Trigger Sweep (Immediate real-time feedback, trigger Inngest workflow)
  const handleTriggerSweep = async () => {
    setIsTriggering(true);
    userSelectedStageRef.current = false;
    setScanJob({
      status: "RUNNING",
      stage: 1,
      currentStageName: "Dependency Sentinel",
      stageLogs: {
        step1: {
          logs: [
            `[DependencySentinel] Pipeline sweep initiated for ${repository.name}.`,
            `[DependencySentinel] Connecting Inngest event loop and auditing package manifests...`,
          ],
          toolCalls: ["read_package_manifest"],
          status: "running",
        },
      },
      toolCalls: ["read_package_manifest"],
    });
    setSelectedStageId(1);

    try {
      await fetch("/api/modernize/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryId: repository.id }),
      });
    } catch {
      // ignore
    } finally {
      setIsTriggering(false);
    }
  };

  const isJobRunning = scanJob?.status === "RUNNING";
  const currentRunningStage = scanJob?.stage || 0;
  const stageLogsData = scanJob?.stageLogs || {};

  const selectedStageDef =
    STAGE_DEFINITIONS.find((s) => s.id === selectedStageId) || STAGE_DEFINITIONS[0];
  const selectedStageRunData = stageLogsData[selectedStageDef.key];

  return (
    <div className="flex-1 w-full overflow-y-auto px-6 lg:px-10 py-8 select-none bg-[#09060C]">
      <div className="w-full max-w-7xl mx-auto space-y-6">
        {/* Top Header & Back Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#261829] pb-6">
          <div className="space-y-1">
            <Link
              href="/dashboard/automations"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-white transition-colors mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Automations</span>
            </Link>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#FF2A5F] shadow-[0_0_8px_#FF2A5F]" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#FF2A5F]">
                Pipeline Cockpit
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Autonomous Modernization Pipeline Cockpit
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 font-sans">
              Autonomous AST deprecation sweep, AI Agents tool calling, and Docker sandbox verification.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleTriggerSweep}
              disabled={isJobRunning || isTriggering}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_20px_rgba(255,42,95,0.4)] transition-all hover:bg-[#E11D48] disabled:opacity-50"
            >
              {isJobRunning || isTriggering ? (
                <>
                  <RotateCcw className="h-4 w-4 animate-spin" />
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

        {/* Repository Identity Card */}
        <div className="p-4 rounded-2xl border border-[#28192D] bg-[#140D18] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/10 text-[#FF2A5F] flex items-center justify-center shrink-0">
              <FolderGit2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">{repository.fullName}</h2>
              <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
                <span className="flex items-center gap-1">
                  <GitBranch className="h-3 w-3 text-zinc-500" />
                  {repository.defaultBranch}
                </span>
                <span>•</span>
                <span>{repository.language || "TypeScript"}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-mono font-bold border ${
                isJobRunning
                  ? "bg-[#FF2A5F]/20 text-[#FF2A5F] border-[#FF2A5F]/40 animate-pulse"
                  : scanJob?.status === "COMPLETED"
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-zinc-800 text-zinc-400 border-zinc-700"
              }`}
            >
              {isJobRunning
                ? "Inngest Pipeline Executing"
                : scanJob?.status === "COMPLETED"
                ? "Modernization Verified"
                : "Pipeline Ready"}
            </span>
          </div>
        </div>

        {/* Real Data Empty State Check */}
        {!scanJob && !isJobRunning ? (
          <div className="rounded-2xl border border-[#28192D] bg-[#140D18] p-12 text-center space-y-4">
            <Layers className="h-10 w-10 text-zinc-600 mx-auto" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white font-mono">No Modernization Runs Found</h3>
              <p className="text-xs text-zinc-500 font-sans max-w-md mx-auto leading-relaxed">
                No previous AST runs found for this repository. Trigger a sweep to execute the real 5-stage Inngest durable pipeline.
              </p>
            </div>
            <button
              type="button"
              onClick={handleTriggerSweep}
              className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] text-white text-xs font-bold shadow-[0_0_20px_rgba(255,42,95,0.4)] hover:bg-[#E11D48]"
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
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 block pb-1">
                Pipeline Execution Stages
              </span>

              {STAGE_DEFINITIONS.map((stage) => {
                const isSelected = selectedStageId === stage.id;
                const isStageActive = isJobRunning && currentRunningStage === stage.id;
                const isStageCompleted =
                  (scanJob?.status === "COMPLETED" && currentRunningStage >= stage.id) ||
                  (isJobRunning && currentRunningStage > stage.id);
                const isLocked = isJobRunning && currentRunningStage < stage.id;
                const stageData = stageLogsData[stage.key];

                return (
                  <div
                    key={stage.id}
                    onClick={() => {
                      if (isLocked) return;
                      userSelectedStageRef.current = true;
                      setSelectedStageId(stage.id);
                    }}
                    className={`rounded-2xl border p-4 transition-all flex items-center justify-between gap-3 ${
                      isLocked
                        ? "opacity-40 cursor-not-allowed border-[#261829] bg-[#0A060D]"
                        : isSelected
                        ? "cursor-pointer border-[#FF2A5F] bg-[#1F0E20] shadow-[0_0_20px_rgba(255,42,95,0.25)]"
                        : "cursor-pointer border-[#261829] bg-[#140D18] hover:border-zinc-700"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 text-xs font-mono font-bold ${
                          isStageActive
                            ? "border-[#FF2A5F] bg-[#FF2A5F]/20 text-[#FF2A5F] animate-pulse"
                            : isStageCompleted
                            ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-400"
                            : isLocked
                            ? "border-zinc-800 bg-[#09060C] text-zinc-600"
                            : isSelected
                            ? "border-[#FF2A5F]/40 bg-[#140D18] text-[#FF2A5F]"
                            : "border-[#28192D] bg-[#0E0812] text-zinc-500"
                        }`}
                      >
                        {isStageActive ? (
                          <RotateCcw className="h-4 w-4 animate-spin" />
                        ) : isStageCompleted ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : isLocked ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : (
                          stage.id
                        )}
                      </div>

                      <div className="min-w-0 space-y-0.5">
                        <span className="text-[10px] font-mono text-zinc-500 uppercase">
                          Stage {stage.id}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                          {stage.name}
                        </h4>
                        <p className="text-[11px] text-zinc-400 truncate">{stage.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`text-[9.5px] font-mono uppercase px-2 py-0.5 rounded-full ${
                          isStageActive
                            ? "bg-[#FF2A5F]/20 text-[#FF2A5F] border border-[#FF2A5F]/40 font-bold"
                            : isStageCompleted
                            ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                            : "bg-zinc-800 text-zinc-500"
                        }`}
                      >
                        {isStageActive ? "RUNNING" : isStageCompleted ? "DONE" : "PENDING"}
                      </span>
                      {stageData?.duration && (
                        <span className="text-[10px] font-mono text-zinc-500">
                          {stageData.duration}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right: Deep Stage Diagnostics, Tool Calls & Real Terminal Logs */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-2xl border border-[#28192D] bg-[#140D18] p-6 shadow-2xl space-y-6">
                {/* Stage Header */}
                <div className="space-y-1 border-b border-[#261829] pb-4">
                  <span className="text-[10.5px] font-mono uppercase tracking-wider text-[#FF2A5F]">
                    Deep Stage Diagnostics
                  </span>
                  <h3 className="text-lg font-black text-white">
                    Stage {selectedStageDef.id}: {selectedStageDef.name}
                  </h3>
                  <p className="text-xs text-zinc-400">{selectedStageDef.details}</p>
                </div>

                {/* 3 Metrics Cards */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-[#28192D] bg-[#0E0812] p-3 space-y-1">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                      Stage Duration
                    </span>
                    <p className="text-base font-bold text-white font-mono">
                      {selectedStageRunData?.duration || (isJobRunning ? "In progress..." : "—")}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#28192D] bg-[#0E0812] p-3 space-y-1">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                      Auto-Retries
                    </span>
                    <p className="text-base font-bold text-emerald-400 font-mono">
                      0 / 3 (Healthy)
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#28192D] bg-[#0E0812] p-3 space-y-1">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                      AI Concurrency
                    </span>
                    <p className="text-base font-bold text-[#38BDF8] font-mono">Limit 5</p>
                  </div>
                </div>

                {/* AI Agent Tool Calls */}
                <div className="space-y-2">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 block">
                    AI Agent Tool Calls
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {(selectedStageRunData?.toolCalls || scanJob?.toolCalls || []).length === 0 ? (
                      <span className="text-xs font-mono text-zinc-600">Pending execution</span>
                    ) : (
                      (selectedStageRunData?.toolCalls || scanJob?.toolCalls || []).map((tool: string) => (
                        <span
                          key={tool}
                          className="px-2.5 py-1 rounded-lg border border-[#28192D] bg-[#0E0812] text-xs font-mono text-zinc-300 shadow-sm"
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
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                      <Terminal className="h-3.5 w-3.5 text-[#FF2A5F]" />
                      <span>Real-Time Inngest Execution Logs</span>
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500">
                      {isJobRunning ? "Streaming..." : "Persisted"}
                    </span>
                  </div>

                  <div className="p-4 rounded-xl border border-[#261829] bg-[#09060C] text-xs font-mono text-zinc-300 space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar">
                    {selectedStageRunData?.logs && selectedStageRunData.logs.length > 0 ? (
                      selectedStageRunData.logs.map((log: string, i: number) => (
                        <div key={i} className="flex items-start gap-2">
                          <span className="text-[#FF2A5F] shrink-0">{">"}</span>
                          <span className="leading-relaxed">{log}</span>
                        </div>
                      ))
                    ) : (
                      <div className="text-zinc-600 italic">No logs recorded for this stage yet.</div>
                    )}
                  </div>
                </div>

                {/* Action Button: View Synthesized Codemod Diffs */}
                <div className="pt-2">
                  <Link
                    href="/dashboard/migrations"
                    className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] text-white text-xs font-bold shadow-[0_0_20px_rgba(255,42,95,0.4)] hover:bg-[#E11D48] transition-all"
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
