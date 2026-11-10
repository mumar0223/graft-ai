"use client";

import * as React from "react";
import {
  GitBranch,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  GitPullRequest,
  Code2,
  Layers,
  RefreshCw,
  FileCode,
} from "lucide-react";

interface DashboardCockpitProps {
  user: {
    id: string;
    name?: string | null;
    email: string;
    avatarUrl?: string | null;
    githubUsername?: string | null;
  };
  initialRepositories?: Array<{
    id: string;
    name: string;
    fullName: string;
    defaultBranch: string;
    healthScore: number;
    scanFrequency: string;
  }>;
}

export function DashboardCockpit({
  user,
  initialRepositories = [],
}: DashboardCockpitProps) {
  const [isSweeping, setIsSweeping] = React.useState(false);
  const [sweepNotice, setSweepNotice] = React.useState<string | null>(null);

  // Active Repositories state
  const [repositories, setRepositories] = React.useState([
    {
      id: "repo-1",
      name: "commerce-core",
      fullName: "graft-org/commerce-core",
      defaultBranch: "main",
      healthScore: 98,
      activeFlags: 3,
      cronActive: true,
      lastScan: "12m ago",
    },
    {
      id: "repo-2",
      name: "web-client-next",
      fullName: "graft-org/web-client-next",
      defaultBranch: "main",
      healthScore: 94,
      activeFlags: 12,
      cronActive: true,
      lastScan: "2h ago",
    },
    {
      id: "repo-3",
      name: "api-gateway",
      fullName: "graft-org/api-gateway",
      defaultBranch: "develop",
      healthScore: 91,
      activeFlags: 9,
      cronActive: true,
      lastScan: "5h ago",
    },
  ]);

  // Flagged Deprecations Feed
  const [flaggedItems] = React.useState([
    {
      id: "flag-1",
      repo: "web-client-next",
      file: "app/checkout/navigation.tsx:14",
      deprecatedSymbol: "router.push(url, as, { shallow: true })",
      modernTarget: "router.push(url, { scroll: false })",
      severity: "CRITICAL",
      prStatus: "PR Ready #142",
      category: "Next.js App Router",
    },
    {
      id: "flag-2",
      repo: "api-gateway",
      file: "lib/security/crypto-token.ts:42",
      deprecatedSymbol: "new Buffer(secret, 'base64')",
      modernTarget: "Buffer.from(secret, 'base64')",
      severity: "CRITICAL",
      prStatus: "PR Ready #143",
      category: "Node.js Core APIs",
    },
    {
      id: "flag-3",
      repo: "commerce-core",
      file: "components/cart/modal.tsx:88",
      deprecatedSymbol: "defaultProps = { open: false }",
      modernTarget: "function Modal({ open = false })",
      severity: "WARNING",
      prStatus: "PR Merged #138",
      category: "React 19 Compatibility",
    },
    {
      id: "flag-4",
      repo: "commerce-core",
      file: "lib/database/connection.ts:27",
      deprecatedSymbol: "prisma.$on('query', ...)",
      modernTarget: "prisma.$extends({ ... })",
      severity: "LOW",
      prStatus: "Staged Diffs",
      category: "Prisma 7 Client",
    },
  ]);

  // 7-day Scan & Resolution Chart Data
  const weeklyAnalytics = [
    { day: "Mon", flagged: 18, resolved: 16 },
    { day: "Tue", flagged: 24, resolved: 22 },
    { day: "Wed", flagged: 15, resolved: 14 },
    { day: "Thu", flagged: 28, resolved: 26 },
    { day: "Fri", flagged: 19, resolved: 19 },
    { day: "Sat", flagged: 12, resolved: 12 },
    { day: "Sun", flagged: 24, resolved: 21 },
  ];

  // Tech Stack Breakdown
  const techBreakdown = [
    { name: "Next.js 16 App Router", percentage: 42, count: 10, color: "bg-crimson" },
    { name: "React 19 Compatibility", percentage: 28, count: 7, color: "bg-rose-500" },
    { name: "Deprecated Node.js APIs", percentage: 18, count: 4, color: "bg-amber-400" },
    { name: "Outdated Dependencies", percentage: 12, count: 3, color: "bg-sky-400" },
  ];

  const handleTriggerSweep = () => {
    setIsSweeping(true);
    setSweepNotice("AST scan in progress: Traversing syntax trees across 3 repositories...");
    setTimeout(() => {
      setIsSweeping(false);
      setSweepNotice("AST Sweep Complete: 24 symbols verified. 0 syntax regressions found.");
      setTimeout(() => setSweepNotice(null), 5000);
    }, 2200);
  };

  const toggleCron = (repoId: string) => {
    setRepositories((prev) =>
      prev.map((r) => (r.id === repoId ? { ...r, cronActive: !r.cronActive } : r))
    );
  };

  const displayName = user.name || user.email.split("@")[0];

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
      {/* Main Scrollable Cockpit */}
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 select-none">
        <div className="w-full max-w-6xl mx-auto space-y-8">
          {/* Sweep Notice Toast */}
          {sweepNotice && (
            <div className="rounded-xl border border-crimson/40 bg-card/90 backdrop-blur-xl p-3 text-xs text-crimson flex items-center justify-between shadow-crimson-glow animate-in fade-in duration-200">
              <div className="flex items-center gap-2">
                <RefreshCw className={`h-4 w-4 ${isSweeping ? "animate-spin" : ""}`} />
                <span>{sweepNotice}</span>
              </div>
              <button
                onClick={() => setSweepNotice(null)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {/* 1. USER PROFILE & HEALTH OVERVIEW BANNER */}
          <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-card/75 backdrop-blur-2xl p-6 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                  <span className="font-mono text-xs text-muted-foreground uppercase tracking-wider">
                    Developer Operations Overview
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                  Welcome back,{" "}
                  <span className="text-crimson font-mono">
                    {displayName}
                  </span>
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl font-sans">
                  Overall Monorepo Health is <strong className="text-emerald-400 font-semibold">96% (Grade A)</strong>. All 3 connected repositories are synchronized for the nightly <strong className="text-foreground font-mono">02:00 AM IST</strong> modernization sweep.
                </p>
              </div>

              {/* Health Scorecard Badge */}
              <div className="flex items-center gap-4 bg-secondary/40 border border-border/70 rounded-xl p-4 shrink-0 backdrop-blur-xl">
                <div className="text-right">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                    Global Health
                  </div>
                  <div className="text-3xl font-black text-emerald-400 font-mono tracking-tight flex items-center justify-end gap-1">
                    96<span className="text-lg text-emerald-500">%</span>
                  </div>
                </div>
                <div className="h-12 w-12 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center text-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
                  <ShieldCheck className="h-6 w-6" />
                </div>
              </div>
            </div>
          </div>

          {/* 2. TOP TELEMETRY METRIC CARDS (4 CARDS) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1 */}
            <div className="rounded-xl border border-border/70 bg-card/70 backdrop-blur-xl p-5 transition-all hover:border-crimson/50 hover:shadow-crimson-glow group">
              <div className="flex items-center justify-between text-muted-foreground mb-3">
                <span className="text-xs font-medium">Connected Repos</span>
                <GitBranch className="h-4 w-4 text-crimson group-hover:scale-110 transition-transform" />
              </div>
              <div className="text-2xl font-black text-foreground font-mono">
                3 <span className="text-xs font-normal text-muted-foreground">Monorepos</span>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
                <CheckCircle2 className="h-3 w-3" />
                <span>100% Branches Synced</span>
              </div>
            </div>

            {/* Card 2 */}
            <div className="rounded-xl border border-border/70 bg-card/70 backdrop-blur-xl p-5 transition-all hover:border-crimson/50 hover:shadow-crimson-glow group">
              <div className="flex items-center justify-between text-muted-foreground mb-3">
                <span className="text-xs font-medium">Active Deprecations</span>
                <AlertTriangle className="h-4 w-4 text-amber-400 group-hover:scale-110 transition-transform" />
              </div>
              <div className="text-2xl font-black text-foreground font-mono">
                24 <span className="text-xs font-normal text-muted-foreground">Flags</span>
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground font-mono">
                <span className="text-red-400 font-semibold">6 High</span> •{" "}
                <span className="text-amber-400 font-semibold">12 Med</span> •{" "}
                <span>6 Minor</span>
              </div>
            </div>

            {/* Card 3 */}
            <div className="rounded-xl border border-border/70 bg-card/70 backdrop-blur-xl p-5 transition-all hover:border-crimson/50 hover:shadow-crimson-glow group">
              <div className="flex items-center justify-between text-muted-foreground mb-3">
                <span className="text-xs font-medium">Nightly Sweeps</span>
                <Clock className="h-4 w-4 text-crimson group-hover:scale-110 transition-transform" />
              </div>
              <div className="text-2xl font-black text-foreground font-mono">
                14 <span className="text-xs font-normal text-muted-foreground">Completed</span>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-crimson" />
                <span className="font-mono text-[11px]">02:00 AM IST Schedule</span>
              </div>
            </div>

            {/* Card 4 */}
            <div className="rounded-xl border border-border/70 bg-card/70 backdrop-blur-xl p-5 transition-all hover:border-crimson/50 hover:shadow-crimson-glow group">
              <div className="flex items-center justify-between text-muted-foreground mb-3">
                <span className="text-xs font-medium">Verified PRs Merged</span>
                <GitPullRequest className="h-4 w-4 text-emerald-400 group-hover:scale-110 transition-transform" />
              </div>
              <div className="text-2xl font-black text-foreground font-mono">
                8 <span className="text-xs font-normal text-muted-foreground">Pull Requests</span>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
                <CheckCircle2 className="h-3 w-3" />
                <span>0 Test Regressions</span>
              </div>
            </div>
          </div>

          {/* 3. VISUAL ANALYTICS & GRAPHS (2 PANELS) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Panel: 7-Day Deprecation & Resolution Bar Chart (7 cols) */}
            <div className="lg:col-span-7 rounded-2xl border border-border/70 bg-card/70 backdrop-blur-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    7-Day Deprecation &amp; Resolution Volume
                  </h3>
                  <p className="text-xs text-muted-foreground font-sans mt-0.5">
                    Comparison of flagged AST symbols vs. automated verified codemods applied
                  </p>
                </div>

                {/* Chart Legend */}
                <div className="flex items-center gap-4 text-[11px] font-mono">
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-sm bg-crimson shadow-sm" />
                    <span>Flagged</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400 shadow-sm" />
                    <span>Resolved</span>
                  </div>
                </div>
              </div>

              {/* Visual Bar Chart */}
              <div className="pt-6">
                <div className="h-48 flex items-end justify-between gap-3 px-2 border-b border-border/80 pb-2">
                  {weeklyAnalytics.map((item) => {
                    const maxVal = 30;
                    const flaggedHeight = (item.flagged / maxVal) * 100;
                    const resolvedHeight = (item.resolved / maxVal) * 100;

                    return (
                      <div
                        key={item.day}
                        className="flex-1 flex flex-col items-center gap-2 group h-full justify-end"
                      >
                        <div className="w-full flex items-end justify-center gap-1 h-full">
                          {/* Flagged Bar */}
                          <div
                            style={{ height: `${flaggedHeight}%` }}
                            title={`${item.flagged} Flagged on ${item.day}`}
                            className="w-3 sm:w-4 rounded-t bg-crimson opacity-85 hover:opacity-100 transition-all shadow-crimson-glow"
                          />
                          {/* Resolved Bar */}
                          <div
                            style={{ height: `${resolvedHeight}%` }}
                            title={`${item.resolved} Resolved on ${item.day}`}
                            className="w-3 sm:w-4 rounded-t bg-emerald-500 opacity-85 hover:opacity-100 transition-all shadow-[0_0_10px_rgba(16,185,129,0.3)]"
                          />
                        </div>
                        <span className="text-[10px] font-mono text-muted-foreground group-hover:text-foreground transition-colors">
                          {item.day}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Panel: Deprecation Breakdown by Tech Stack (5 cols) */}
            <div className="lg:col-span-5 rounded-2xl border border-border/70 bg-card/70 backdrop-blur-xl p-6 space-y-5">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Deprecation Distribution by Stack
                </h3>
                <p className="text-xs text-muted-foreground font-sans mt-0.5">
                  Breakdown of active flags across runtime environments
                </p>
              </div>

              <div className="space-y-4 pt-1">
                {techBreakdown.map((tech) => (
                  <div key={tech.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{tech.name}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {tech.percentage}% ({tech.count})
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                      <div
                        style={{ width: `${tech.percentage}%` }}
                        className={`h-full rounded-full ${tech.color}`}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-border/70 flex items-center justify-between text-[11px] text-muted-foreground font-mono">
                <span>Total Active Flags: 24</span>
                <span className="text-crimson font-semibold">Priority: High</span>
              </div>
            </div>
          </div>

          {/* 4. CONNECTED REPOSITORIES TABLE */}
          <div className="rounded-2xl border border-border/70 bg-card/70 backdrop-blur-xl overflow-hidden shadow-lg">
            <div className="p-5 border-b border-border/70 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Connected Repositories
                </h3>
                <p className="text-xs text-muted-foreground font-sans">
                  Monitored codebases configured for automated AST resurrection
                </p>
              </div>
              <span className="font-mono text-xs text-muted-foreground bg-secondary px-2.5 py-1 rounded-md border border-border">
                {repositories.length} Active
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-secondary/40 text-[11px] font-mono text-muted-foreground border-b border-border/70">
                  <tr>
                    <th className="py-3 px-5 font-semibold">Repository</th>
                    <th className="py-3 px-4 font-semibold">Branch</th>
                    <th className="py-3 px-4 font-semibold">Health Score</th>
                    <th className="py-3 px-4 font-semibold">Flags</th>
                    <th className="py-3 px-4 font-semibold">Nightly Cron</th>
                    <th className="py-3 px-4 font-semibold">Last Sweep</th>
                    <th className="py-3 px-5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 font-sans">
                  {repositories.map((repo) => (
                    <tr
                      key={repo.id}
                      className="hover:bg-secondary/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <GitBranch className="h-4 w-4 text-crimson" />
                          <span className="font-mono font-medium text-foreground">
                            {repo.fullName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-muted-foreground text-[11px]">
                        {repo.defaultBranch}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 font-mono font-bold text-emerald-400 bg-emerald-950/40 border border-emerald-500/30 px-2 py-0.5 rounded text-[11px]">
                          {repo.healthScore}%
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono">
                        <span className="text-amber-400 font-semibold">{repo.activeFlags}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => toggleCron(repo.id)}
                          className={`cursor-pointer font-mono text-[10px] px-2 py-0.5 rounded-full border transition-all ${
                            repo.cronActive
                              ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-400"
                              : "border-border bg-secondary text-muted-foreground"
                          }`}
                        >
                          {repo.cronActive ? "● Active 02:00 AM" : "○ Paused"}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-muted-foreground text-[11px]">
                        {repo.lastScan}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={handleTriggerSweep}
                          className="cursor-pointer text-[11px] font-semibold text-crimson hover:underline transition-colors"
                        >
                          Sweep Now →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 5. DISCOVERED FLAGS & AUDIT LOG TABLE */}
          <div className="rounded-2xl border border-border/70 bg-card/70 backdrop-blur-xl overflow-hidden shadow-lg">
            <div className="p-5 border-b border-border/70 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Discovered Deprecations &amp; Audit Log
                </h3>
                <p className="text-xs text-muted-foreground font-sans">
                  Live AST findings with deterministic replacement targets and PR readiness
                </p>
              </div>
              <span className="font-mono text-xs text-crimson bg-crimson/10 border border-crimson/30 px-2.5 py-1 rounded-md">
                4 Recent Findings
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-secondary/40 text-[11px] font-mono text-muted-foreground border-b border-border/70">
                  <tr>
                    <th className="py-3 px-5 font-semibold">File &amp; Line</th>
                    <th className="py-3 px-4 font-semibold">Deprecated Syntax</th>
                    <th className="py-3 px-4 font-semibold">Modern Target</th>
                    <th className="py-3 px-4 font-semibold">Severity</th>
                    <th className="py-3 px-5 font-semibold text-right">PR Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 font-mono text-[11px]">
                  {flaggedItems.map((flag) => (
                    <tr
                      key={flag.id}
                      className="hover:bg-secondary/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <FileCode className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-foreground font-medium">{flag.file}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-rose-400 bg-rose-950/15">
                        <code>{flag.deprecatedSymbol}</code>
                      </td>
                      <td className="py-3.5 px-4 text-emerald-400 bg-emerald-950/15">
                        <code>{flag.modernTarget}</code>
                      </td>
                      <td className="py-3.5 px-4 font-sans">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            flag.severity === "CRITICAL"
                              ? "bg-rose-950/60 text-rose-400 border border-rose-500/30"
                              : flag.severity === "WARNING"
                              ? "bg-amber-950/60 text-amber-400 border border-amber-500/30"
                              : "bg-sky-950/60 text-sky-400 border border-sky-500/30"
                          }`}
                        >
                          {flag.severity}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right font-sans">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                            flag.prStatus.includes("Merged")
                              ? "text-emerald-400"
                              : "text-crimson"
                          }`}
                        >
                          <GitPullRequest className="h-3 w-3" />
                          <span>{flag.prStatus}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
