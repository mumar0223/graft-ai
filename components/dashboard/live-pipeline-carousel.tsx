"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cpu,
  GitBranch,
  Maximize2,
  Pause,
  Play,
  RotateCw,
  Terminal,
  FileDiff,
  ExternalLink,
} from "lucide-react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from "@/components/ui/carousel";
import type { DashboardScanJobItem } from "@/lib/dashboard/cockpit-data";
import { getStageStatus } from "@/lib/automation/pipeline-stages";

const PIPELINE_STAGES = [
  { id: 1, name: "Dependency Sentinel", key: "step1" },
  { id: 2, name: "Deep AST Archaeologist", key: "step2" },
  { id: 3, name: "AI Codemod Synthesizer", key: "step3" },
  { id: 4, name: "Sandbox Verification", key: "step4" },
  { id: 5, name: "Autonomous PR", key: "step5" },
];

interface LivePipelineCarouselProps {
  initialJobs: DashboardScanJobItem[];
  initialNowMs: number;
  onTriggerSweep: (repositoryId: string) => Promise<void>;
  onJobFinished?: () => void;
  triggeringRepoId?: string | null;
}

function formatDuration(startedAt: string, completedAt: string | null, nowMs: number): string {
  const start = new Date(startedAt).getTime();
  const end = completedAt ? new Date(completedAt).getTime() : nowMs;
  const totalSec = Math.max(0, Math.floor((end - start) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0 ? `${mins}m ${String(secs).padStart(2, "0")}s` : `${secs}s`;
}

function getStageExtract(job: DashboardScanJobItem) {
  const stageNum = Math.min(Math.max(job.stage || 1, 1), 5);
  const logsObj = job.stageLogs || {};
  const activeStep = logsObj[`step${stageNum}`] as Record<string, unknown> | undefined;

  let stepLogs: string[] = [];
  if (activeStep && Array.isArray(activeStep.logs)) {
    stepLogs = activeStep.logs.map((l) => String(l)).filter(Boolean);
  } else {
    // Fallback to latest populated stage logs if current stage hasn't appended logs yet
    for (let s = 5; s >= 1; s--) {
      const candidate = logsObj[`step${s}`] as Record<string, unknown> | undefined;
      if (candidate && Array.isArray(candidate.logs) && candidate.logs.length > 0) {
        stepLogs = candidate.logs.map((l) => String(l)).filter(Boolean);
        break;
      }
    }
  }

  // Tool calls belong to the current stage only; never borrow another stage's tools.
  let stepTools: string[] = [];
  if (activeStep && Array.isArray(activeStep.toolCalls)) {
    stepTools = activeStep.toolCalls.map((t) => String(t)).filter(Boolean);
  }

  return {
    latestLogs: stepLogs.slice(-2),
    toolCalls: stepTools.slice(0, 4),
  };
}

export function LivePipelineCarousel({
  initialJobs,
  initialNowMs,
  onTriggerSweep,
  onJobFinished,
  triggeringRepoId,
}: LivePipelineCarouselProps) {
  const [sseSnapshot, setSseSnapshot] = React.useState<{
    jobs: DashboardScanJobItem[];
    activeCount: number;
  } | null>(null);
  const [carouselApi, setCarouselApi] = React.useState<CarouselApi>();
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [isPaused, setIsPaused] = React.useState(false);
  const [nowMs, setNowMs] = React.useState<number>(initialNowMs);
  const serverOffsetRef = React.useRef(0);

  const fallbackState = React.useMemo(() => {
    const active = initialJobs.filter((j) => j.status === "RUNNING" || j.status === "QUEUED");
    return {
      jobs: active.length > 0 ? active : initialJobs.slice(0, 5),
      activeCount: active.length,
    };
  }, [initialJobs]);

  const jobs = sseSnapshot ? sseSnapshot.jobs : fallbackState.jobs;
  const activeCount = sseSnapshot ? sseSnapshot.activeCount : fallbackState.activeCount;

  // Sync latest client clock cleanly via deferred callback (identical SSR & hydration render)
  React.useEffect(() => {
    const timer = setTimeout(() => setNowMs(Date.now()), 0);
    return () => clearTimeout(timer);
  }, []);

  React.useEffect(() => {
    const resetOverride = () => setSseSnapshot(null);
    window.addEventListener("graft:pipeline-sync", resetOverride);
    return () => window.removeEventListener("graft:pipeline-sync", resetOverride);
  }, []);

  const prevRunningIdsRef = React.useRef<Set<string>>(
    new Set(
      initialJobs
        .filter((j) => j.status === "RUNNING" || j.status === "QUEUED")
        .map((j) => j.id)
    )
  );
  const onJobFinishedRef = React.useRef(onJobFinished);
  React.useEffect(() => {
    onJobFinishedRef.current = onJobFinished;
  }, [onJobFinished]);

  // On-demand SSE connection: active only while pipelines are running or explicitly started
  const [streamSignal, setStreamSignal] = React.useState<number>(() =>
    initialJobs.some((j) => j.status === "RUNNING" || j.status === "QUEUED") ? 1 : 0
  );

  React.useEffect(() => {
    const handleStart = () => setStreamSignal((n) => n + 1);
    window.addEventListener("graft:pipeline-started", handleStart);
    return () => window.removeEventListener("graft:pipeline-started", handleStart);
  }, []);

  React.useEffect(() => {
    if (streamSignal === 0) return;

    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/modernize/stream/active");
      es.addEventListener("snapshot", (event: MessageEvent) => {
        try {
          const payload = JSON.parse(event.data) as {
            activeCount: number;
            jobs: DashboardScanJobItem[];
            serverNow?: number;
          };
          if (typeof payload.serverNow === "number") {
            serverOffsetRef.current = payload.serverNow - Date.now();
          }
          const incoming = Array.isArray(payload.jobs) ? payload.jobs : [];
          setSseSnapshot({
            jobs: incoming,
            activeCount: Number(payload.activeCount) || 0,
          });

          const nextRunningIds = new Set(
            incoming
              .filter((j) => j.status === "RUNNING" || j.status === "QUEUED")
              .map((j) => j.id)
          );

          // Check if any previously running job transitioned to COMPLETED / FAILED
          let completedAny = false;
          prevRunningIdsRef.current.forEach((id) => {
            if (!nextRunningIds.has(id)) {
              completedAny = true;
            }
          });
          prevRunningIdsRef.current = nextRunningIds;

          if (completedAny) {
            onJobFinishedRef.current?.();
            window.dispatchEvent(new CustomEvent("graft:fetch-notifications"));
          }
        } catch {
          // ignore malformed SSE packet
        }
      });

      // Server emits `idle` when 0 jobs remain active -> close cleanly to prevent reconnect loops
      es.addEventListener("idle", () => {
        es?.close();
        es = null;
      });
    } catch {
      // ignore SSE setup errors cleanly
    }

    return () => {
      es?.close();
    };
  }, [streamSignal]);

  // Tick elapsed timer on the server's clock while any job is RUNNING / QUEUED
  React.useEffect(() => {
    if (activeCount === 0) return;
    const timer = setInterval(() => setNowMs(Date.now() + serverOffsetRef.current), 1000);
    return () => clearInterval(timer);
  }, [activeCount]);

  // Track Embla selected slide index
  React.useEffect(() => {
    if (!carouselApi) return;
    const updateIndex = () => setCurrentIndex(carouselApi.selectedScrollSnap());
    updateIndex();
    carouselApi.on("select", updateIndex);
    carouselApi.on("reInit", updateIndex);
    return () => {
      carouselApi.off("select", updateIndex);
      carouselApi.off("reInit", updateIndex);
    };
  }, [carouselApi]);

  const hasMultiple = jobs.length > 1;

  // Auto-advance carousel only when multiple cards exist and user isn't hovering/focusing
  React.useEffect(() => {
    if (!carouselApi || !hasMultiple || isPaused) return;
    const timer = setInterval(() => {
      carouselApi.scrollNext();
    }, 4500);
    return () => clearInterval(timer);
  }, [carouselApi, hasMultiple, isPaused]);

  if (jobs.length === 0) {
    return (
      <div className="rounded-2xl border border-border/70 bg-card/70 backdrop-blur-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-xl border border-crimson/30 bg-crimson/10 flex items-center justify-center text-crimson shrink-0">
            <Cpu className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-zinc-500" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                Live Pipeline Monitor
              </span>
            </div>
            <h3 className="text-sm font-bold text-foreground">
              No Modernization Pipelines Executed Yet
            </h3>
            <p className="text-xs text-muted-foreground font-sans">
              Trigger a 5-stage AST sweep on any connected repository below to monitor real-time stages here.
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/automations"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border/80 bg-secondary/60 hover:border-crimson/50 text-xs font-mono font-semibold text-foreground transition-colors shrink-0"
        >
          <Activity className="h-3.5 w-3.5 text-crimson" />
          <span>Open Automations</span>
        </Link>
      </div>
    );
  }

  return (
    <div
      className="group/carousel relative rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 shadow-xl space-y-4"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {activeCount > 0 ? (
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF2A5F] opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FF2A5F]" />
            </span>
          ) : (
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          )}
          <h2 className="text-sm font-bold text-foreground tracking-tight">
            {activeCount > 0
              ? `Live Pipeline Execution (${activeCount} Running)`
              : "Recent Pipeline Executions"}
          </h2>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full border border-border/80 bg-secondary/60 text-muted-foreground">
            {activeCount > 0 ? "Real-time SSE" : "Latest Runs"}
          </span>
        </div>

        {/* Slide telemetry & hover pause indicator (only shown when > 1 slide) */}
        <div className="flex items-center gap-3">
          {hasMultiple && (
            <AnimatePresence mode="wait">
              {isPaused ? (
                <motion.span
                  key="paused"
                  initial={{ opacity: 0, y: -2 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 2 }}
                  className="inline-flex items-center gap-1 text-[10.5px] font-mono text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full"
                >
                  <Pause className="h-2.5 w-2.5" />
                  <span>Paused</span>
                </motion.span>
              ) : (
                <motion.span
                  key="auto"
                  initial={{ opacity: 0, y: -2 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 2 }}
                  className="inline-flex items-center gap-1 text-[10.5px] font-mono text-muted-foreground"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF2A5F] animate-pulse" />
                  <span>Auto-cycling ({currentIndex + 1}/{jobs.length})</span>
                </motion.span>
              )}
            </AnimatePresence>
          )}

          {hasMultiple && (
            <div className="flex items-center gap-1.5">
              {jobs.map((job, idx) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => carouselApi?.scrollTo(idx)}
                  aria-label={`View pipeline ${job.repoName}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === currentIndex
                      ? "w-5 bg-[#FF2A5F]"
                      : "w-1.5 bg-zinc-600 hover:bg-zinc-400"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Embla Carousel + Hover-Revealed Prev/Next Buttons (ONLY rendered when > 1 card) */}
      <div className="relative">
        <Carousel
          setApi={setCarouselApi}
          opts={{ loop: hasMultiple, align: "start" }}
          className="w-full"
        >
          <CarouselContent>
            {jobs.map((job) => {
              const isRunning = job.status === "RUNNING" || job.status === "QUEUED";
              const isFailed = job.status === "FAILED";
              const isCompleted = job.status === "COMPLETED";
              const isStaged = job.status === "STAGED";
              const step5 = (job.stageLogs?.step5 ?? null) as { prUrl?: unknown; prNumber?: unknown } | null;
              const prUrl =
                typeof step5?.prUrl === "string" && step5.prUrl.startsWith("https://github.com/") ? step5.prUrl : null;
              const prNumber = typeof step5?.prNumber === "number" ? step5.prNumber : null;
              const currentStage = Math.min(Math.max(job.stage || 1, 1), 5);
              const { latestLogs, toolCalls } = getStageExtract(job);
              const elapsedLabel = formatDuration(job.startedAt, job.completedAt, nowMs);

              return (
                <CarouselItem key={job.id}>
                  <motion.div
                    layout
                    initial={{ opacity: 0.7 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.25 }}
                    className={`rounded-xl border p-4 sm:p-5 space-y-4 transition-colors ${
                      isRunning
                        ? "border-[#FF2A5F]/45 bg-[#120916]/90 shadow-[0_0_24px_rgba(255,42,95,0.12)]"
                        : isFailed
                        ? "border-rose-500/35 bg-[#120912]/85"
                        : "border-border/70 bg-[#0E0913]/85"
                    }`}
                  >
                    {/* Card Top Metadata Row */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${
                            isRunning
                              ? "border-[#FF2A5F]/50 bg-[#FF2A5F]/15 text-[#FF2A5F]"
                              : isCompleted
                              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                              : isStaged
                              ? "border-amber-500/40 bg-amber-500/15 text-amber-400"
                              : "border-rose-500/40 bg-rose-500/15 text-rose-400"
                          }`}
                        >
                          {isRunning ? (
                            <RotateCw className="h-4.5 w-4.5 animate-spin" />
                          ) : isCompleted ? (
                            <CheckCircle2 className="h-4.5 w-4.5" />
                          ) : isStaged ? (
                            <FileDiff className="h-4.5 w-4.5" />
                          ) : (
                            <AlertTriangle className="h-4.5 w-4.5" />
                          )}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-white truncate">
                              {job.repoFullName}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded border border-border/70 bg-secondary/70 px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                              <GitBranch className="h-2.5 w-2.5 text-[#FF2A5F]" />
                              {job.defaultBranch}
                            </span>
                            <span className="rounded bg-white/5 border border-white/10 px-1.5 py-0.5 text-[10px] font-mono text-zinc-300">
                              {job.language}
                            </span>
                            <span className="rounded bg-[#FF2A5F]/10 border border-[#FF2A5F]/25 px-1.5 py-0.5 text-[10px] font-mono text-[#FF6B8E]">
                              {job.triggeredBy}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground truncate">
                            {isRunning
                              ? `Active Stage ${currentStage}/5: ${job.currentStageName || PIPELINE_STAGES[currentStage - 1]?.name}`
                              : job.error || job.summary || `Stage ${currentStage}/5 (${job.status})`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-secondary/50 px-2.5 py-1 text-[11px] font-mono text-zinc-300">
                          <Clock className="h-3 w-3 text-[#FF2A5F]" />
                          {elapsedLabel}
                        </span>

                        {!isRunning && (
                          <button
                            type="button"
                            disabled={triggeringRepoId === job.repositoryId}
                            onClick={() => onTriggerSweep(job.repositoryId)}
                            className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 hover:bg-[#FF2A5F] text-[#FF6B8E] hover:text-white px-2.5 py-1 text-[11px] font-mono font-semibold transition-all disabled:opacity-50"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span>Re-run</span>
                          </button>
                        )}

                        {prUrl ? (
                          <a
                            href={prUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 px-2.5 py-1 text-[11px] font-mono font-semibold transition-colors"
                          >
                            <span>{prNumber ? `View PR #${prNumber}` : "View PR"}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (isCompleted || isStaged) && (
                          <Link
                            href={`/dashboard/migration-studio/review?repo=${job.repositoryId}&job=${job.id}`}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-mono font-semibold transition-colors ${
                              isStaged
                                ? "border-[#FF2A5F]/50 bg-[#FF2A5F]/15 hover:bg-[#FF2A5F] text-[#FF6B8E] hover:text-white"
                                : "border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300"
                            }`}
                          >
                            {isStaged ? "See Code Diff →" : "Review Diffs →"}
                          </Link>
                        )}

                        <Link
                          href={`/dashboard/automations/pipeline?repo=${job.repositoryId}&job=${job.id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border/80 bg-secondary/60 hover:border-[#FF2A5F]/50 px-2.5 py-1 text-[11px] font-mono text-zinc-200 transition-colors"
                          title="Inspect full pipeline diagnostics"
                        >
                          <Maximize2 className="h-3 w-3" />
                          <span className="hidden sm:inline">Pipeline</span>
                        </Link>
                      </div>
                    </div>

                    {/* 5-Stage Progress Stepper */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {PIPELINE_STAGES.map((stageDef) => {
                        const stageMeta = job.stageLogs?.[stageDef.key] as
                          | Record<string, unknown>
                          | undefined;
                        const stageDuration =
                          stageMeta && typeof stageMeta.duration === "string"
                            ? stageMeta.duration
                            : null;
                        // Each stage reads its own saved record.
                        const stageStatus = getStageStatus(job, stageDef.id);
                        const isStageDone = stageStatus === "done";
                        const isStageStaged = stageStatus === "staged";
                        const isStageActive = stageStatus === "running";
                        const isStageFailed = stageStatus === "failed";

                        return (
                          <div
                            key={stageDef.id}
                            className={`rounded-lg border px-2.5 py-2 text-[11px] transition-all ${
                              isStageActive
                                ? "border-[#FF2A5F]/60 bg-[#FF2A5F]/15 text-white shadow-[0_0_12px_rgba(255,42,95,0.2)]"
                                : isStageDone
                                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                                : isStageStaged
                                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                                : isStageFailed
                                ? "border-rose-500/45 bg-rose-500/10 text-rose-300"
                                : "border-border/50 bg-secondary/30 text-muted-foreground"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 font-mono text-[10px] mb-1">
                              <span>Step {stageDef.id}</span>
                              {isStageActive ? (
                                <span className="h-1.5 w-1.5 rounded-full bg-[#FF2A5F] animate-ping" />
                              ) : isStageDone ? (
                                <span className="text-emerald-400 font-bold">
                                  {stageDuration || "Done"}
                                </span>
                              ) : isStageStaged ? (
                                <span className="text-amber-400 font-bold">Staged</span>
                              ) : isStageFailed ? (
                                <span className="text-rose-400 font-bold">Failed</span>
                              ) : (
                                <span>Queued</span>
                              )}
                            </div>
                            <div className="font-semibold truncate">{stageDef.name}</div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Live Log Tail & Active Tools */}
                    {(latestLogs.length > 0 || toolCalls.length > 0) && (
                      <div className="rounded-lg border border-[#28192D] bg-[#08050B] px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono">
                        <div className="space-y-0.5 min-w-0 flex-1">
                          {latestLogs.map((line, i) => (
                            <div key={i} className="flex items-start gap-1.5 text-zinc-300">
                              <Terminal className="h-3 w-3 mt-0.5 text-[#FF2A5F] shrink-0" />
                              <span className="leading-relaxed break-words [overflow-wrap:anywhere]">{line}</span>
                            </div>
                          ))}
                        </div>
                        {toolCalls.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {toolCalls.map((toolName) => (
                              <span
                                key={toolName}
                                className="rounded bg-[#1A0E1B] border border-[#28192D] px-2 py-0.5 text-[10px] text-[#FF6B8E]"
                              >
                                {toolName}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                </CarouselItem>
              );
            })}
          </CarouselContent>
        </Carousel>

        {/* Hover-Revealed Left / Right Buttons — ONLY rendered when more than 1 slide exists */}
        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={() => carouselApi?.scrollPrev()}
              aria-label="Previous pipeline card"
              className="opacity-0 pointer-events-none group-hover/carousel:opacity-100 group-hover/carousel:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto transition-all duration-200 absolute left-2 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full border border-[#28192D] bg-[#140D18]/90 backdrop-blur-md text-zinc-200 hover:border-[#FF2A5F] hover:text-white hover:bg-[#FF2A5F]/20 shadow-lg flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => carouselApi?.scrollNext()}
              aria-label="Next pipeline card"
              className="opacity-0 pointer-events-none group-hover/carousel:opacity-100 group-hover/carousel:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto transition-all duration-200 absolute right-2 top-1/2 -translate-y-1/2 z-10 h-9 w-9 rounded-full border border-[#28192D] bg-[#140D18]/90 backdrop-blur-md text-zinc-200 hover:border-[#FF2A5F] hover:text-white hover:bg-[#FF2A5F]/20 shadow-lg flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

