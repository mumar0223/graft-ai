"use client";

import * as React from "react";
import Link from "next/link";
import { formatDistance } from "date-fns";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bell,
  Clock,
  Cpu,
  FileCode,
  GitBranch,
  GitPullRequest,
  Layers,
  Network,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Bot,
} from "lucide-react";
import type { DashboardCockpitData, DashboardRepoSummary } from "@/lib/dashboard/cockpit-data";
import { parseScanFrequency } from "@/lib/automation/schedule";
import { LivePipelineCarousel } from "./live-pipeline-carousel";
import { DashboardAnalyticsGrid } from "./dashboard-analytics-grid";
import { DashboardOperationsPanels } from "./dashboard-operations-panels";
import { FloatingToast, type FloatingToastState } from "@/components/ui/floating-toast";

interface DashboardCockpitProps {
  user: {
    id: string;
    name?: string | null;
    email: string;
    avatarUrl?: string | null;
    githubUsername?: string | null;
  };
  initialData: DashboardCockpitData;
}

function getHealthGrade(score: number | null): { label: string; colorClass: string } {
  if (score === null) {
    return { label: "Pending First Scan", colorClass: "text-zinc-400" };
  }
  if (score >= 90) return { label: "Grade A", colorClass: "text-emerald-400" };
  if (score >= 75) return { label: "Grade B", colorClass: "text-sky-400" };
  if (score >= 60) return { label: "Grade C", colorClass: "text-amber-400" };
  return { label: "Needs Refactor", colorClass: "text-[#FF2A5F]" };
}

function formatFrequencyLabel(frequency: string): string {
  const parsed = parseScanFrequency(frequency);
  if (!parsed) return "Custom";
  switch (parsed.kind) {
    case "daily":
      return "Daily";
    case "weekly":
      return "Weekly";
    case "monthly":
      return "Monthly";
    case "every_n_days":
      return `Every ${parsed.days}d`;
    case "one_time":
      return "One-time";
    case "webhook":
      return "On Push";
  }
}

function formatRepoSchedule(repo: DashboardRepoSummary): string {
  const freq = formatFrequencyLabel(repo.scanFrequency);
  if (repo.scanFrequency === "webhook") return freq;
  const hh = String(repo.scanHour ?? 12).padStart(2, "0");
  const mm = String(repo.scanMinute ?? 0).padStart(2, "0");
  return `${freq} ${hh}:${mm} ${repo.scanAmPm || "AM"}`;
}

/** Local wall-clock time. Only call after mount, so server and client render the same HTML. */
function formatLocalDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

const RUN_STATUS_BADGE: Record<string, { label: string; className: string }> = {
  RUNNING: { label: "Running", className: "border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF6B8E]" },
  QUEUED: { label: "Queued", className: "border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF6B8E]" },
  COMPLETED: { label: "PR Opened", className: "border-emerald-500/35 bg-emerald-950/40 text-emerald-400" },
  STAGED: { label: "Staged", className: "border-amber-500/35 bg-amber-950/40 text-amber-400" },
  FAILED: { label: "Failed", className: "border-rose-500/35 bg-rose-950/40 text-rose-400" },
};

function formatRelativeTime(iso: string | null, referenceMs: number): string {
  if (!iso) return "Unscanned";
  try {
    return formatDistance(new Date(iso), new Date(referenceMs), { addSuffix: true });
  } catch {
    return "—";
  }
}

export function DashboardCockpit({ user, initialData }: DashboardCockpitProps) {
  const [data, setData] = React.useState<DashboardCockpitData>(initialData);
  const [nowMs, setNowMs] = React.useState<number>(initialData.serverTimestamp);
  const [hasMounted, setHasMounted] = React.useState(false);
  const [repoSearch, setRepoSearch] = React.useState("");
  const [findingFilter, setFindingFilter] = React.useState<string>("ALL");
  const [togglingRepoId, setTogglingRepoId] = React.useState<string | null>(null);
  const [triggeringRepoId, setTriggeringRepoId] = React.useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [isTriggeringSecurity, setIsTriggeringSecurity] = React.useState(false);
  const [toast, setToast] = React.useState<FloatingToastState | null>(null);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setNowMs(Date.now());
      setHasMounted(true);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const displayName = user.name || user.email.split("@")[0];

  const refreshDashboard = React.useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) {
        const fresh = (await res.json()) as DashboardCockpitData;
        setData(fresh);
        setNowMs(fresh.serverTimestamp || Date.now());
        window.dispatchEvent(new CustomEvent("graft:pipeline-sync"));
      }
    } catch {
      // keep current state on transient failure
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Poll dashboard ONLY while a background Security Watch `after()` scan is actively executing
  React.useEffect(() => {
    if (data.securitySummary.runningScans === 0) return;
    const timer = setInterval(() => {
      void refreshDashboard();
      window.dispatchEvent(new CustomEvent("graft:fetch-notifications"));
    }, 2500);
    return () => clearInterval(timer);
  }, [data.securitySummary.runningScans, refreshDashboard]);

  const handleTriggerSecurityScan = async () => {
    setIsTriggeringSecurity(true);
    setToast(null);
    try {
      const res = await fetch("/api/vulnerabilities/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scanAll: true }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        setToast({
          type: "ERROR",
          message: payload.error || "Unable to start security scan right now.",
        });
        return;
      }
      setToast({
        type: "INFO",
        message: payload.message || "Instant security vulnerability audit started in background.",
      });
      await refreshDashboard();
    } catch {
      setToast({
        type: "ERROR",
        message: "Unable to reach vulnerability scanner endpoint right now.",
      });
    } finally {
      setIsTriggeringSecurity(false);
    }
  };

  const handleToggleCron = async (repo: DashboardRepoSummary) => {
    const nextEnabled = !repo.scanEnabled;
    setTogglingRepoId(repo.id);
    // Optimistic toggle
    setData((prev) => ({
      ...prev,
      repositories: prev.repositories.map((r) =>
        r.id === repo.id ? { ...r, scanEnabled: nextEnabled } : r
      ),
    }));

    try {
      const res = await fetch(`/api/repositories/${repo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scanEnabled: nextEnabled }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || "Failed to update schedule.");
      }
      setToast({
        type: "SUCCESS",
        message: `${repo.name} schedule ${nextEnabled ? "activated" : "paused"}.`,
      });
      void refreshDashboard();
    } catch (err) {
      // Revert on failure
      setData((prev) => ({
        ...prev,
        repositories: prev.repositories.map((r) =>
          r.id === repo.id ? { ...r, scanEnabled: repo.scanEnabled } : r
        ),
      }));
      setToast({
        type: "ERROR",
        message: err instanceof Error ? err.message : "Failed to update schedule.",
      });
    } finally {
      setTogglingRepoId(null);
    }
  };

  const handleTriggerSweep = async (repositoryId: string) => {
    const repo = data.repositories.find((r) => r.id === repositoryId);
    setTriggeringRepoId(repositoryId);
    setToast(null);

    try {
      const res = await fetch("/api/modernize/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repositoryId }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({
          type: "ERROR",
          message:
            payload?.error ||
            "Could not start background pipeline worker. Please try again later.",
        });
        return;
      }
      setToast({
        type: "INFO",
        message: `Triggered 5-stage AST sweep for ${repo?.fullName || "repository"} — live status active above.`,
      });
      window.dispatchEvent(new CustomEvent("graft:pipeline-started"));
      void refreshDashboard();
    } catch {
      setToast({
        type: "ERROR",
        message: "Unable to reach pipeline trigger endpoint right now.",
      });
    } finally {
      setTriggeringRepoId(null);
    }
  };

  const filteredRepos = React.useMemo(() => {
    const q = repoSearch.trim().toLowerCase();
    if (!q) return data.repositories;
    return data.repositories.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.fullName.toLowerCase().includes(q) ||
        r.language.toLowerCase().includes(q)
    );
  }, [data.repositories, repoSearch]);

  const filteredFindings = React.useMemo(() => {
    if (findingFilter === "ALL") return data.recentFindings;
    return data.recentFindings.filter((f) => f.status === findingFilter);
  }, [data.recentFindings, findingFilter]);

  const { metrics } = data;
  const grade = getHealthGrade(metrics.globalHealthScore);
  const activeDeprecations = metrics.pendingFindings + metrics.patchedFindings;

  const nextRunLabel = metrics.nextRun
    ? `${metrics.nextRun.repoName} ${formatRelativeTime(metrics.nextRun.at, nowMs)}${
        hasMounted ? ` (${formatLocalDateTime(metrics.nextRun.at)})` : ""
      }`
    : metrics.onPushReposCount > 0
    ? "on the next push to a default branch"
    : metrics.totalRepos === 0
    ? "no connected repositories"
    : "all schedules paused";

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 pb-8">
        <div className="w-full max-w-6xl mx-auto space-y-7">
          {/* Welcome Header */}

          {/* 1. EXECUTIVE OPERATIONS OVERVIEW BANNER */}
          <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-card/75 backdrop-blur-2xl p-6 shadow-xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={`inline-flex h-2 w-2 rounded-full ${
                      metrics.runningScanJobs > 0
                        ? "bg-[#FF2A5F] animate-ping"
                        : metrics.totalRepos > 0
                        ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                        : "bg-zinc-500"
                    }`}
                  />
                  <span className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                    Developer Operations Overview
                  </span>
                  {metrics.runningScanJobs > 0 && (
                    <span className="rounded-full bg-[#FF2A5F]/15 border border-[#FF2A5F]/40 px-2 py-0.5 text-[10px] font-mono font-bold text-[#FF6B8E]">
                      {metrics.runningScanJobs} Active Pipeline
                      {metrics.runningScanJobs === 1 ? "" : "s"}
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                  Welcome back, <span className="text-crimson font-mono">{displayName}</span>
                </h1>

                <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl font-sans leading-relaxed">
                  {metrics.totalRepos === 0 ? (
                    <>
                      No repositories connected yet. Link a GitHub repository to begin automated
                      dependency auditing, AST mapping, and PR modernization.
                    </>
                  ) : metrics.scannedReposCount === 0 ? (
                    <>
                      <strong className="text-foreground">{metrics.totalRepos}</strong> connected{" "}
                      {metrics.totalRepos === 1 ? "repository awaiting" : "repositories awaiting"}{" "}
                      their first AST scan. Next run:{" "}
                      <strong className="text-foreground font-mono">
                        {nextRunLabel}
                      </strong>
                      .
                    </>
                  ) : (
                    <>
                      Scanned workspace health averages{" "}
                      <strong className={`${grade.colorClass} font-semibold`}>
                        {metrics.globalHealthScore}% ({grade.label})
                      </strong>{" "}
                      across{" "}
                      <strong className="text-foreground">
                        {metrics.scannedReposCount}/{metrics.totalRepos}
                      </strong>{" "}
                      scanned repositories. Next run:{" "}
                      <strong className="text-foreground font-mono">
                        {nextRunLabel}
                      </strong>
                      .
                    </>
                  )}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <Link
                    href="/dashboard/connect"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-crimson bg-crimson hover:bg-crimson/90 text-white px-3.5 py-2 text-xs font-mono font-semibold shadow-crimson-glow transition-all"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Connect Repo</span>
                  </Link>
                  <Link
                    href="/dashboard/agent-studio"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-border/80 bg-secondary/60 hover:border-crimson/50 text-foreground px-3.5 py-2 text-xs font-mono font-semibold transition-all"
                  >
                    <Bot className="h-3.5 w-3.5 text-crimson" />
                    <span>Open Agent Studio</span>
                  </Link>
                  <button
                    type="button"
                    onClick={refreshDashboard}
                    disabled={isRefreshing}
                    className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-secondary/40 hover:bg-secondary/70 text-muted-foreground hover:text-foreground px-3 py-2 text-xs font-mono transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
                    <span>Sync Telemetry</span>
                  </button>
                </div>
              </div>

              {/* Health Scorecard Badge */}
              <div className="flex items-center gap-4 bg-secondary/40 border border-border/70 rounded-xl p-4 shrink-0 backdrop-blur-xl">
                <div className="text-right">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    Global Health
                  </div>
                  <div className={`text-3xl font-black font-mono tracking-tight ${grade.colorClass}`}>
                    {metrics.globalHealthScore !== null ? (
                      <>
                        {metrics.globalHealthScore}
                        <span className="text-lg opacity-80">%</span>
                      </>
                    ) : (
                      <span className="text-xl">—</span>
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-muted-foreground">{grade.label}</div>
                </div>
                <div className="h-12 w-12 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.15)]">
                  <ShieldCheck className="h-6 w-6" />
                </div>
              </div>
            </div>
          </div>

          {/* 2. REAL-TIME LIVE PIPELINE STAGES CAROUSEL (Auto-rotates >1 card, hover pauses + shows arrows) */}
          <LivePipelineCarousel
            initialJobs={data.recentJobs}
            initialNowMs={data.serverTimestamp}
            onTriggerSweep={handleTriggerSweep}
            onJobFinished={refreshDashboard}
            triggeringRepoId={triggeringRepoId}
          />

          {/* 3. TOP TELEMETRY METRIC CARDS (REAL DB VALUES ONLY) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 transition-all hover:border-crimson/50">
              <div className="flex items-center justify-between text-muted-foreground mb-2.5">
                <span className="text-xs font-medium">Connected Repositories</span>
                <GitBranch className="h-4 w-4 text-crimson" />
              </div>
              <div className="text-2xl font-black text-foreground font-mono">
                {metrics.totalRepos}{" "}
                <span className="text-xs font-normal text-muted-foreground">Repos</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-muted-foreground">
                <span className="text-emerald-400">{metrics.scannedReposCount} Scanned</span>
                <span>•</span>
                <span>{metrics.cronEnabledCount - metrics.onPushReposCount} Scheduled</span>
                {metrics.onPushReposCount > 0 && (
                  <>
                    <span>•</span>
                    <span>{metrics.onPushReposCount} On Push</span>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 transition-all hover:border-crimson/50">
              <div className="flex items-center justify-between text-muted-foreground mb-2.5">
                <span className="text-xs font-medium">Active Deprecations</span>
                <AlertTriangle className="h-4 w-4 text-amber-400" />
              </div>
              <div className="text-2xl font-black text-foreground font-mono">
                {activeDeprecations}{" "}
                <span className="text-xs font-normal text-muted-foreground">Open</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-muted-foreground">
                <span className="text-[#FF6B8E]">{metrics.patchedFindings} Patch Ready</span>
                <span>•</span>
                <span className="text-amber-400">{metrics.pendingFindings} Pending</span>
                <span>•</span>
                <span className="text-emerald-400">{metrics.prOpenedFindings} Resolved</span>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 transition-all hover:border-crimson/50">
              <div className="flex items-center justify-between text-muted-foreground mb-2.5">
                <span className="text-xs font-medium">Modernization Sweeps</span>
                <Clock className="h-4 w-4 text-crimson" />
              </div>
              <div className="text-2xl font-black text-foreground font-mono">
                {metrics.totalScanJobs}{" "}
                <span className="text-xs font-normal text-muted-foreground">Runs</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-muted-foreground">
                <span className="text-emerald-400">{metrics.completedScanJobs} Passed</span>
                <span>•</span>
                <span className="text-rose-400">{metrics.failedScanJobs} Failed</span>
                {metrics.sweepSuccessRate !== null && (
                  <>
                    <span>•</span>
                    <span>{metrics.sweepSuccessRate}% Pass</span>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 transition-all hover:border-crimson/50">
              <div className="flex items-center justify-between text-muted-foreground mb-2.5">
                <span className="text-xs font-medium">Verified PRs</span>
                <GitPullRequest className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black text-foreground font-mono">
                {data.pullRequests.total}{" "}
                <span className="text-xs font-normal text-muted-foreground">PRs Opened</span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-muted-foreground">
                <span className="text-amber-400">{data.awaitingReview.length} Awaiting Review</span>
                <span>•</span>
                <span className="text-sky-400">{metrics.totalGraphNodes} AST Nodes</span>
              </div>
            </div>
          </div>

          {/* COMPACT INFRASTRUCTURE & AI SESSIONS BAR */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <Link
              href="/dashboard/codebase-map"
              className="rounded-xl border border-border/60 bg-card/55 px-4 py-3 flex items-center justify-between hover:border-crimson/40 transition-colors"
            >
              <span className="text-muted-foreground flex items-center gap-2">
                <Network className="h-3.5 w-3.5 text-crimson" />
                Graph Edges
              </span>
              <span className="font-bold text-foreground">{metrics.totalGraphEdges}</span>
            </Link>
            <Link
              href="/dashboard/agent-studio"
              className="rounded-xl border border-border/60 bg-card/55 px-4 py-3 flex items-center justify-between hover:border-crimson/40 transition-colors"
            >
              <span className="text-muted-foreground flex items-center gap-2">
                <Bot className="h-3.5 w-3.5 text-crimson" />
                Studio Chats
              </span>
              <span className="font-bold text-foreground">{metrics.studioConversations}</span>
            </Link>
            <Link
              href="/dashboard/codebase-map"
              className="rounded-xl border border-border/60 bg-card/55 px-4 py-3 flex items-center justify-between hover:border-crimson/40 transition-colors"
            >
              <span className="text-muted-foreground flex items-center gap-2">
                <Cpu className="h-3.5 w-3.5 text-sky-400" />
                Map AI Chats
              </span>
              <span className="font-bold text-foreground">{metrics.sidebarConversations}</span>
            </Link>
            <Link
              href="/dashboard/notifications"
              className="rounded-xl border border-border/60 bg-card/55 px-4 py-3 flex items-center justify-between hover:border-crimson/40 transition-colors"
            >
              <span className="text-muted-foreground flex items-center gap-2">
                <Bell className="h-3.5 w-3.5 text-amber-400" />
                Unread Alerts
              </span>
              <span className="font-bold text-foreground">{metrics.unreadNotifications}</span>
            </Link>
          </div>

          {/* 3A. PIPELINE OPERATIONS: timing, outcomes, verification, review queue, PRs */}
          <DashboardOperationsPanels data={data} nowMs={nowMs} />

          {/* 3B. INSTANT SECURITY REPORT & CVE ADVISORY WATCH CARD */}
          <div className="rounded-2xl border border-[#28192D] bg-card/80 backdrop-blur-xl p-5 shadow-lg space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    data.securitySummary.vulnerablePackages > 0
                      ? "border-[#FF2A5F]/45 bg-[#FF2A5F]/15 text-[#FF6B8E]"
                      : "border-emerald-500/35 bg-emerald-500/10 text-emerald-400"
                  }`}
                >
                  {data.securitySummary.vulnerablePackages > 0 ? (
                    <ShieldAlert className="h-5 w-5" />
                  ) : (
                    <ShieldCheck className="h-5 w-5" />
                  )}
                </div>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-foreground">
                      Instant Security Report &amp; Advisory Watch
                    </h3>
                    <span className="text-[10.5px] font-mono px-2 py-0.5 rounded-full border border-border/70 bg-secondary/60 text-muted-foreground">
                      {data.securitySummary.auditedRepos}/{metrics.totalRepos} Audited
                    </span>
                    {data.securitySummary.runningScans > 0 && (
                      <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono px-2 py-0.5 rounded-full border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF6B8E]">
                        <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                        Scanning {data.securitySummary.runningScans} Repo(s)...
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground font-sans">
                    Real-time OSV.dev advisory check with Upgrade/Downgrade versioning and AST code-impact verdicts (runs cleanly in background via Next.js after).
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={
                    isTriggeringSecurity ||
                    data.securitySummary.runningScans > 0 ||
                    metrics.totalRepos === 0
                  }
                  onClick={handleTriggerSecurityScan}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 hover:bg-[#FF2A5F] text-[#FF6B8E] hover:text-white px-3 py-1.5 text-xs font-mono font-semibold transition-all disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      isTriggeringSecurity || data.securitySummary.runningScans > 0
                        ? "animate-spin"
                        : ""
                    }`}
                  />
                  <span>
                    {data.securitySummary.runningScans > 0
                      ? "Scanning..."
                      : "Instant Security Scan"}
                  </span>
                </button>
                <Link
                  href="/dashboard/vulnerabilities"
                  className="inline-flex items-center gap-1 rounded-xl border border-border/80 bg-secondary/60 hover:border-crimson/50 px-3 py-1.5 text-xs font-mono font-semibold text-foreground transition-colors"
                >
                  <span>Security Hub</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
              <div className="rounded-xl border border-border/60 bg-secondary/35 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Vulnerable Packages
                </div>
                <div className="mt-1 text-lg font-black text-foreground">
                  {data.securitySummary.vulnerablePackages}
                  <span className="ml-2 text-[11px] font-normal text-rose-400">
                    {data.securitySummary.criticalCount} Crit / {data.securitySummary.highCount} High
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-border/60 bg-secondary/35 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Recommended Action
                </div>
                <div className="mt-1 text-sm font-bold text-foreground">
                  <span className="text-emerald-400">{data.securitySummary.upgradeCount} Upgrade</span>
                  <span className="text-muted-foreground"> • </span>
                  <span className="text-amber-400">{data.securitySummary.downgradeCount} Downgrade</span>
                </div>
              </div>
              <div className="rounded-xl border border-border/60 bg-secondary/35 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Code Impact Verdict
                </div>
                <div className="mt-1 text-sm font-bold text-foreground">
                  <span className="text-[#FF6B8E]">{data.securitySummary.codeChangeCount} Need Code Fix</span>
                  <span className="text-muted-foreground"> • </span>
                  <span className="text-sky-400">{data.securitySummary.leaveAsIsCount} Leave As-Is</span>
                </div>
              </div>
              <div className="rounded-xl border border-border/60 bg-secondary/35 p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Last Audited
                </div>
                <div className="mt-1 text-sm font-bold text-foreground truncate">
                  {formatRelativeTime(data.securitySummary.lastAuditedAt, nowMs)}
                </div>
              </div>
            </div>

            {data.securitySummary.atRiskRepos.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                {data.securitySummary.atRiskRepos.map((repoSec) => (
                  <Link
                    key={repoSec.repositoryId}
                    href={`/dashboard/vulnerabilities/${repoSec.repositoryId}`}
                    className="rounded-xl border border-border/70 bg-secondary/25 hover:border-[#FF2A5F]/50 px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-foreground truncate">
                        {repoSec.fullName}
                      </div>
                      <div className="text-[10.5px] font-mono text-muted-foreground">
                        {repoSec.vulnerableCount} CVE(s) •{" "}
                        {repoSec.codeChangeCount > 0
                          ? `${repoSec.codeChangeCount} code update(s) needed`
                          : "Safe manifest-only bump"}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border border-[#FF2A5F]/35 bg-[#FF2A5F]/15 px-2 py-0.5 text-[10.5px] font-mono font-bold text-[#FF6B8E]">
                      Risk {repoSec.riskScore}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* 4. INTERACTIVE RECHARTS ANALYTICS SUITE */}
          <DashboardAnalyticsGrid
            activity={data.activity}
            serverTimestamp={data.serverTimestamp}
            repoComparisonData={data.repoComparisonData}
            stackBreakdown={data.stackBreakdown}
            findingTotals={{
              total: metrics.totalFindings,
              pending: metrics.pendingFindings,
              patched: metrics.patchedFindings,
              prOpened: metrics.prOpenedFindings,
            }}
          />

          {/* 5. CONNECTED REPOSITORIES COMMAND TABLE */}
          <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl overflow-hidden shadow-lg">
            <div className="p-5 border-b border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Connected Repositories ({data.repositories.length})
                </h3>
                <p className="text-xs text-muted-foreground font-sans">
                  Real repository health, mapped AST modules, schedule controls, and live sweep triggers
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                    placeholder="Filter repositories..."
                    className="h-8 rounded-lg border border-border/80 bg-secondary/50 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-crimson focus:outline-none"
                  />
                </div>
                <span className="font-mono text-xs text-muted-foreground bg-secondary px-2.5 py-1 rounded-md border border-border">
                  {filteredRepos.length} Shown
                </span>
              </div>
            </div>

            {filteredRepos.length === 0 ? (
              <div className="p-8 text-center text-xs font-mono text-muted-foreground">
                {data.repositories.length === 0
                  ? "No connected repositories yet. Connect a repository to populate live metrics."
                  : "No repositories match your search filter."}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-secondary/40 text-[11px] font-mono text-muted-foreground border-b border-border/70">
                    <tr>
                      <th className="py-3 px-5 font-semibold">Repository</th>
                      <th className="py-3 px-3 font-semibold">Stack</th>
                      <th className="py-3 px-3 font-semibold">Health</th>
                      <th className="py-3 px-3 font-semibold">Flags / PRs</th>
                      <th className="py-3 px-3 font-semibold">AST Nodes</th>
                      <th className="py-3 px-3 font-semibold">Schedule</th>
                      <th className="py-3 px-3 font-semibold">Last Run</th>
                      <th className="py-3 px-5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 font-sans">
                    {filteredRepos.map((repo) => (
                      <tr key={repo.id} className="hover:bg-secondary/30 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <GitBranch className="h-3.5 w-3.5 text-crimson shrink-0" />
                              <span className="font-mono font-semibold text-foreground">
                                {repo.fullName}
                              </span>
                            </div>
                            <span className="text-[10.5px] font-mono text-muted-foreground pl-5">
                              {repo.defaultBranch}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[11px] text-zinc-300">
                          {repo.language}
                        </td>
                        <td className="py-3.5 px-3">
                          {repo.isScanned ? (
                            <span
                              className={`inline-flex items-center font-mono font-bold px-2 py-0.5 rounded text-[11px] border ${
                                repo.healthScore >= 85
                                  ? "text-emerald-400 bg-emerald-950/40 border-emerald-500/30"
                                  : repo.healthScore >= 65
                                  ? "text-amber-400 bg-amber-950/40 border-amber-500/30"
                                  : "text-[#FF6B8E] bg-[#FF2A5F]/15 border-[#FF2A5F]/35"
                              }`}
                            >
                              {repo.healthScore}%
                            </span>
                          ) : (
                            <span className="inline-flex items-center font-mono text-[11px] text-zinc-400 bg-secondary/70 border border-border px-2 py-0.5 rounded">
                              Unscanned
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[11px]">
                          <span className="text-amber-400 font-semibold">
                            {repo.activeFindingCount}
                          </span>
                          <span className="text-zinc-500"> / </span>
                          <span className="text-emerald-400">
                            {repo.pullRequestCount} PR{repo.pullRequestCount === 1 ? "" : "s"}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[11px] text-sky-400">
                          {repo.graphNodeCount > 0 ? repo.graphNodeCount : "—"}
                        </td>
                        <td className="py-3.5 px-3">
                          <button
                            type="button"
                            disabled={togglingRepoId === repo.id}
                            onClick={() => handleToggleCron(repo)}
                            className={`cursor-pointer font-mono text-[10px] px-2.5 py-1 rounded-full border transition-all disabled:opacity-50 ${
                              repo.scanEnabled
                                ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-400 hover:bg-emerald-950/50"
                                : "border-border bg-secondary text-muted-foreground hover:text-foreground"
                            }`}
                          >
                            {repo.scanEnabled ? `● ${formatRepoSchedule(repo)}` : "○ Paused"}
                          </button>
                          {repo.scanEnabled && repo.nextScanAt && repo.scanFrequency !== "webhook" && (
                            <div className="mt-1 pl-1 text-[10px] font-mono text-muted-foreground">
                              Next {formatRelativeTime(repo.nextScanAt, nowMs)}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-[11px]">
                          {repo.lastRunStatus && repo.lastRunId ? (
                            <Link
                              href={`/dashboard/automations/pipeline?repo=${repo.id}&job=${repo.lastRunId}`}
                              className="inline-flex flex-col gap-0.5 hover:opacity-90"
                            >
                              <span
                                className={`inline-flex w-fit items-center rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                                  (RUN_STATUS_BADGE[repo.lastRunStatus] ?? RUN_STATUS_BADGE.FAILED).className
                                }`}
                              >
                                {(RUN_STATUS_BADGE[repo.lastRunStatus] ?? { label: repo.lastRunStatus }).label}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {formatRelativeTime(repo.lastRunAt, nowMs)}
                              </span>
                            </Link>
                          ) : (
                            <span className="text-muted-foreground">Never run</span>
                          )}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="inline-flex items-center gap-2.5">
                            <Link
                              href={`/dashboard/codebase-map?repo=${repo.id}`}
                              className="text-[11px] font-mono text-muted-foreground hover:text-foreground"
                            >
                              Map
                            </Link>
                            <button
                              type="button"
                              disabled={triggeringRepoId === repo.id}
                              onClick={() => handleTriggerSweep(repo.id)}
                              className="cursor-pointer inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-crimson hover:underline disabled:opacity-50"
                            >
                              <Play className="h-2.5 w-2.5 fill-current" />
                              <span>
                                {triggeringRepoId === repo.id ? "Starting..." : "Sweep Now"}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 6. RECENT FINDINGS TABLE & NOTIFICATIONS FEED */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Flagged Deprecations (8 cols) */}
            <div className="lg:col-span-8 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl overflow-hidden shadow-lg">
              <div className="p-5 border-b border-border/70 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    Recent Deprecation Findings &amp; Staged Diffs
                  </h3>
                  <p className="text-xs text-muted-foreground font-sans">
                    Real PostgreSQL findings with replacement symbols and PR review status
                  </p>
                </div>
                <div className="flex items-center gap-1 rounded-lg border border-border/80 bg-secondary/50 p-0.5 text-[10.5px] font-mono">
                  {(["ALL", "PENDING", "PATCHED", "PR_OPENED"] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setFindingFilter(status)}
                      className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                        findingFilter === status
                          ? "bg-[#FF2A5F] text-white font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {status === "PATCHED" ? "PATCH READY" : status.replace("_", " ")}
                    </button>
                  ))}
                </div>
              </div>

              {filteredFindings.length === 0 ? (
                <div className="p-8 text-center text-xs font-mono text-muted-foreground">
                  No deprecation findings in this filter state yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-secondary/40 text-[11px] font-mono text-muted-foreground border-b border-border/70">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Repo &amp; File</th>
                        <th className="py-3 px-3 font-semibold">Symbol / Version</th>
                        <th className="py-3 px-3 font-semibold">Replacement</th>
                        <th className="py-3 px-4 font-semibold text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60 font-mono text-[11px]">
                      {filteredFindings.slice(0, 8).map((flag) => (
                        <tr key={flag.id} className="hover:bg-secondary/30 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <FileCode className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              <div className="min-w-0">
                                <div className="text-foreground font-semibold truncate max-w-[200px]">
                                  {flag.filePath}:{flag.lineNumber}
                                </div>
                                <div className="text-[10px] text-muted-foreground">
                                  {flag.repoName}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-rose-400">
                            <div className="truncate max-w-[160px]">{flag.symbolName}</div>
                            {flag.deprecatedInVersion && (
                              <span className="text-[10px] text-muted-foreground">
                                {flag.deprecatedInVersion}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-emerald-400">
                            <div className="truncate max-w-[160px]">
                              {flag.replacementSymbol || "Needs Review"}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Link
                              href={`/dashboard/migration-studio/review?repo=${flag.repositoryId}&file=${encodeURIComponent(flag.filePath)}`}
                              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold border ${
                                flag.status === "PR_OPENED"
                                  ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-400"
                                  : flag.status === "PATCHED"
                                  ? "border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF6B8E]"
                                  : "border-amber-500/40 bg-amber-950/40 text-amber-400"
                              }`}
                            >
                              <span>
                                {flag.status === "PATCHED"
                                  ? "PATCH READY"
                                  : flag.status === "PR_OPENED"
                                  ? "PR OPENED"
                                  : flag.status}
                              </span>
                              <ArrowUpRight className="h-2.5 w-2.5" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Notifications & System Events (4 cols) */}
            <div className="lg:col-span-4 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#FF2A5F]" />
                  <h3 className="text-sm font-bold text-foreground">System Activity</h3>
                </div>
                <Link
                  href="/dashboard/notifications"
                  className="text-[11px] font-mono text-crimson hover:underline"
                >
                  View All →
                </Link>
              </div>

              {data.recentNotifications.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/70 bg-secondary/20 p-6 text-center text-xs font-mono text-muted-foreground">
                  No pipeline notifications recorded yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.recentNotifications.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border/60 bg-secondary/30 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                            item.type === "SUCCESS"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : item.type === "ERROR"
                              ? "bg-rose-500/15 text-rose-400"
                              : item.type === "WARNING"
                              ? "bg-amber-500/15 text-amber-400"
                              : "bg-sky-500/15 text-sky-400"
                          }`}
                        >
                          {item.type}
                        </span>
                        <span className="text-[10px] font-mono text-muted-foreground">
                          {formatRelativeTime(item.createdAt, nowMs)}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-foreground truncate">
                        {item.title}
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-2">
                        {item.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px] font-mono text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-[#FF2A5F]" />
                  {metrics.unreadNotifications} Unread
                </span>
                <Link
                  href="/dashboard/migration-studio"
                  className="text-foreground hover:text-crimson transition-colors"
                >
                  Migration Studio →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
      <FloatingToast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
