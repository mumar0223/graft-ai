"use client";

import * as React from "react";
import Link from "next/link";
import { formatDistance } from "date-fns";
import {
  ExternalLink,
  FileDiff,
  GitPullRequest,
  ShieldCheck,
  Timer,
  Workflow,
} from "lucide-react";
import type { DashboardCockpitData } from "@/lib/dashboard/cockpit-data";
import { formatStageDuration } from "@/lib/automation/pipeline-stages";
import { PIPELINE_STAGE_DEFINITIONS } from "./pipeline-stage-parts";

interface DashboardOperationsPanelsProps {
  data: DashboardCockpitData;
  nowMs: number;
}

const TRIGGER_LABELS: Record<string, string> = {
  MANUAL: "Manual",
  CRON: "Scheduled",
  WEBHOOK: "On Push",
  STUDIO_AI: "Agent Studio",
};

const PR_SOURCE_LABELS: Record<string, { label: string; className: string }> = {
  PIPELINE: { label: "Pipeline", className: "border-[#FF2A5F]/35 bg-[#FF2A5F]/10 text-[#FF6B8E]" },
  REVIEW: { label: "Review", className: "border-sky-500/35 bg-sky-500/10 text-sky-300" },
  AGENT_STUDIO: { label: "Agent Studio", className: "border-violet-500/35 bg-violet-500/10 text-violet-300" },
  SECURITY: { label: "Security", className: "border-amber-500/35 bg-amber-500/10 text-amber-300" },
  EARLIER: { label: "Earlier", className: "border-border/70 bg-secondary/60 text-muted-foreground" },
};

function relative(iso: string, nowMs: number): string {
  try {
    return formatDistance(new Date(iso), new Date(nowMs), { addSuffix: true });
  } catch {
    return "—";
  }
}

function isSafeGitHubUrl(url: string): boolean {
  return url.startsWith("https://github.com/");
}

export function DashboardOperationsPanels({ data, nowMs }: DashboardOperationsPanelsProps) {
  const { metrics, runTiming, verification, awaitingReview, pullRequests, sweepTriggers } = data;

  const maxAvg = Math.max(1, ...runTiming.stages.map((s) => s.avgMs ?? 0));
  const slowestStageId = runTiming.stages.reduce<number | null>((slowest, s) => {
    if (s.avgMs === null) return slowest;
    const current = slowest === null ? null : runTiming.stages[slowest - 1].avgMs ?? 0;
    return current === null || s.avgMs > current ? s.stageId : slowest;
  }, null);

  const outcomes = [
    { key: "pr", label: "PR Opened", value: metrics.prOpenedScanJobs, bar: "bg-emerald-400", text: "text-emerald-400" },
    { key: "staged", label: "Staged", value: metrics.stagedScanJobs, bar: "bg-amber-400", text: "text-amber-400" },
    { key: "failed", label: "Failed", value: metrics.failedScanJobs, bar: "bg-rose-500", text: "text-rose-400" },
    { key: "running", label: "Running", value: metrics.runningScanJobs, bar: "bg-[#FF2A5F]", text: "text-[#FF6B8E]" },
  ];
  const outcomeTotal = outcomes.reduce((sum, o) => sum + o.value, 0);
  const verifiedRuns = verification.e2bRuns + verification.staticRuns;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* 1. Run timing (7 cols) */}
      <div className="lg:col-span-7 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4 text-[#FF2A5F]" />
              <h3 className="text-sm font-bold text-foreground">Pipeline Run Timing</h3>
            </div>
            <p className="text-xs text-muted-foreground font-sans mt-0.5">
              Average and slowest time per stage, measured from each stage&apos;s saved start time
            </p>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Avg Full Run</div>
            <div className="text-xl font-black font-mono text-foreground">
              {runTiming.avgRunMs !== null ? formatStageDuration(runTiming.avgRunMs) : "—"}
            </div>
            <div className="text-[10px] font-mono text-muted-foreground">
              {runTiming.samples} passed run{runTiming.samples === 1 ? "" : "s"}
            </div>
          </div>
        </div>

        {runTiming.stages.every((s) => s.samples === 0) ? (
          <div className="rounded-xl border border-dashed border-border/70 bg-secondary/25 p-6 text-center text-xs font-mono text-muted-foreground">
            No finished stages recorded yet. Run a sweep to measure stage timing.
          </div>
        ) : (
          <div className="space-y-2.5">
            {runTiming.stages.map((stage) => {
              const def = PIPELINE_STAGE_DEFINITIONS[stage.stageId - 1];
              const widthPct = stage.avgMs !== null ? Math.max(3, Math.round((stage.avgMs / maxAvg) * 100)) : 0;
              const isSlowest = stage.stageId === slowestStageId;
              return (
                <div key={stage.stageId} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[10px] text-muted-foreground shrink-0">{stage.stageId}</span>
                      <span className="font-medium text-foreground truncate">{def?.name}</span>
                      {isSlowest && (
                        <span className="shrink-0 rounded-full border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 px-1.5 py-0.5 text-[9.5px] font-mono font-bold text-[#FF6B8E]">
                          Slowest
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-muted-foreground shrink-0">
                      {stage.avgMs !== null ? (
                        <>
                          <span className="text-foreground font-semibold">{formatStageDuration(stage.avgMs)}</span>
                          {" avg · "}
                          {formatStageDuration(stage.maxMs ?? 0)} max · {stage.samples}
                        </>
                      ) : (
                        "—"
                      )}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                    <div
                      style={{ width: `${widthPct}%` }}
                      className={`h-full rounded-full transition-all ${isSlowest ? "bg-[#FF2A5F]" : "bg-sky-400/80"}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Outcomes, triggers, verification (5 cols) */}
      <div className="lg:col-span-5 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 space-y-5">
        <div>
          <div className="flex items-center gap-2">
            <Workflow className="h-4 w-4 text-[#FF2A5F]" />
            <h3 className="text-sm font-bold text-foreground">Sweep Outcomes &amp; Triggers</h3>
          </div>
          <p className="text-xs text-muted-foreground font-sans mt-0.5">
            All {metrics.totalScanJobs} runs, how they ended, and what started them
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-secondary">
            {outcomeTotal > 0 &&
              outcomes
                .filter((o) => o.value > 0)
                .map((o) => (
                  <div
                    key={o.key}
                    className={`${o.bar} h-full`}
                    style={{ width: `${(o.value / outcomeTotal) * 100}%` }}
                    title={`${o.label}: ${o.value}`}
                  />
                ))}
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono">
            {outcomes.map((o) => (
              <div key={o.key} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-zinc-300">
                  <span className={`h-2 w-2 rounded-full ${o.bar}`} />
                  {o.label}
                </span>
                <span className={`font-bold ${o.text}`}>{o.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">Started By</div>
          <div className="flex flex-wrap gap-1.5">
            {Object.keys(sweepTriggers).length === 0 ? (
              <span className="text-xs font-mono text-muted-foreground">No runs yet</span>
            ) : (
              Object.entries(sweepTriggers)
                .sort((a, b) => b[1] - a[1])
                .map(([trigger, count]) => (
                  <span
                    key={trigger}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-secondary/50 px-2 py-0.5 text-[10.5px] font-mono text-zinc-300"
                  >
                    {TRIGGER_LABELS[trigger] ?? trigger}
                    <span className="font-bold text-foreground">{count}</span>
                  </span>
                ))
            )}
          </div>
        </div>

        <div className="space-y-1.5 pt-1 border-t border-border/60">
          <div className="flex items-center gap-1.5 pt-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            Stage 4 Verification ({verifiedRuns} run{verifiedRuns === 1 ? "" : "s"})
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] font-mono">
            <div className="flex justify-between gap-2">
              <span className="text-zinc-300">E2B Micro-VM</span>
              <span className="font-bold text-emerald-400">{verification.e2bRuns}</span>
            </div>
            <div className="flex justify-between gap-2" title="Syntax-only check, weaker than E2B">
              <span className="text-zinc-300">Static AST</span>
              <span className="font-bold text-amber-400">{verification.staticRuns}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-300">Self-healed</span>
              <span className="font-bold text-sky-400">{verification.selfHealedRuns}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-zinc-300">Blocked</span>
              <span className="font-bold text-rose-400">{verification.failedRuns}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Awaiting review (7 cols) */}
      <div className="lg:col-span-7 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <FileDiff className="h-4 w-4 text-amber-400" />
              <h3 className="text-sm font-bold text-foreground">Awaiting Your Review</h3>
            </div>
            <p className="text-xs text-muted-foreground font-sans mt-0.5">
              Verified runs staged because Auto-Open PRs is off. Review the diff to push.
            </p>
          </div>
          <span className="font-mono text-[11px] text-muted-foreground bg-secondary px-2.5 py-1 rounded-md border border-border">
            {awaitingReview.length} Staged
          </span>
        </div>

        {awaitingReview.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 bg-secondary/25 p-6 text-center text-xs font-mono text-muted-foreground">
            Nothing waiting. Every staged run has been reviewed or replaced by a newer run.
          </div>
        ) : (
          <div className="space-y-2">
            {awaitingReview.map((item) => (
              <div
                key={item.jobId}
                className="rounded-xl border border-border/70 bg-secondary/30 px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono text-xs font-semibold text-foreground truncate">{item.repoFullName}</div>
                  <div className="text-[10.5px] font-mono text-muted-foreground">
                    {item.patchCount} patch{item.patchCount === 1 ? "" : "es"} ready · staged {relative(item.stagedAt, nowMs)}
                  </div>
                </div>
                <Link
                  href={`/dashboard/migration-studio/review?repo=${item.repositoryId}&job=${item.jobId}`}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#FF2A5F]/50 bg-[#FF2A5F]/15 hover:bg-[#FF2A5F] px-2.5 py-1 text-[11px] font-mono font-semibold text-[#FF6B8E] hover:text-white transition-colors"
                >
                  <FileDiff className="h-3 w-3" />
                  <span>See Code Diff</span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Pull requests (5 cols) */}
      <div className="lg:col-span-5 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <GitPullRequest className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-foreground">Pull Requests Opened</h3>
            </div>
            <p className="text-xs text-muted-foreground font-sans mt-0.5">
              Every PR Graft opened, by where it came from
            </p>
          </div>
          <span className="font-mono text-lg font-black text-foreground">{pullRequests.total}</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {Object.entries(pullRequests.bySource)
            .filter(([, count]) => count > 0)
            .map(([source, count]) => {
              const meta = PR_SOURCE_LABELS[source] ?? PR_SOURCE_LABELS.EARLIER;
              return (
                <span
                  key={source}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10.5px] font-mono ${meta.className}`}
                >
                  {meta.label}
                  <span className="font-bold">{count}</span>
                </span>
              );
            })}
        </div>

        {pullRequests.recent.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 bg-secondary/25 p-6 text-center text-xs font-mono text-muted-foreground">
            No pull requests opened yet.
          </div>
        ) : (
          <div className="space-y-1.5">
            {pullRequests.recent.map((pr) => {
              const meta = PR_SOURCE_LABELS[pr.source] ?? PR_SOURCE_LABELS.EARLIER;
              const safe = isSafeGitHubUrl(pr.url);
              const body = (
                <>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground truncate">
                      <span className="font-mono text-emerald-400">#{pr.number}</span> {pr.title}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground">
                      <span className="truncate">{pr.repoName}</span>
                      <span>·</span>
                      <span className={`rounded border px-1 ${meta.className}`}>{meta.label}</span>
                      <span>·</span>
                      <span className="shrink-0">{relative(pr.createdAt, nowMs)}</span>
                    </div>
                  </div>
                  {safe && <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                </>
              );
              return safe ? (
                <a
                  key={pr.id}
                  href={pr.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-border/60 bg-secondary/25 hover:border-emerald-500/40 px-3 py-2 flex items-center justify-between gap-2 transition-colors"
                >
                  {body}
                </a>
              ) : (
                <div
                  key={pr.id}
                  className="rounded-lg border border-border/60 bg-secondary/25 px-3 py-2 flex items-center justify-between gap-2"
                >
                  {body}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
