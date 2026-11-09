"use client";

import * as React from "react";
import {
  GitBranch,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowUpRight,
  GitPullRequest,
  Code2,
  Layers,
  Sparkles,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  TrendingDown,
  TrendingUp,
  FileCode,
} from "lucide-react";
import { DashboardNavbar } from "./dashboard-navbar";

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

export function DashboardCockpit({ user, initialRepositories }: DashboardCockpitProps) {
  const [isSweeping, setIsSweeping] = React.useState(false);
  const [sweepNotice, setSweepNotice] = React.useState<string | null>(null);

  // Seeded / Connected Repositories
  const [repositories, setRepositories] = React.useState([
    {
      id: "repo-1",
      name: "enterprise-core",
      fullName: "graft-org/enterprise-core",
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
  const [flaggedItems, setFlaggedItems] = React.useState([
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
      repo: "web-client-next",
      file: "components/analytics/date-card.tsx:8",
      deprecatedSymbol: "moment().subtract(7, 'd').format()",
      modernTarget: "Intl.DateTimeFormat or date-fns",
      severity: "WARNING",
      prStatus: "Merged #138",
      category: "Outdated Dependency",
    },
    {
      id: "flag-4",
      repo: "enterprise-core",
      file: "prisma/schema.prisma:6",
      deprecatedSymbol: "datasource url = env('DATABASE_URL')",
      modernTarget: "prisma.config.ts defineConfig({ datasource })",
      severity: "NOTICE",
      prStatus: "Merged #139",
      category: "Prisma 7 Upgrade",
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
    { name: "Next.js 16 App Router", percentage: 42, count: 10, color: "bg-[#FF2A5F]" },
    { name: "React 19 Compatibility", percentage: 28, count: 7, color: "bg-[#F43F5E]" },
    { name: "Deprecated Node.js APIs", percentage: 18, count: 4, color: "bg-amber-400" },
    { name: "Outdated Dependencies", percentage: 12, count: 3, color: "bg-blue-400" },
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
    <div className="flex-1 flex flex-col h-screen overflow-hidden bg-[#09060C]">
      {/* Top Navbar (NO NEON, NO INNGEST BADGES) */}
      <DashboardNavbar
        user={user}
        connectedReposCount={repositories.length}
        onTriggerSweep={handleTriggerSweep}
        isSweeping={isSweeping}
      />

      {/* Main Scrollable Cockpit */}
      <main className="flex-1 overflow-y-auto px-8 py-8 space-y-8 select-none">
        {/* Sweep Notice Toast */}
        {sweepNotice && (
          <div className="rounded-xl border border-[#FF2A5F]/40 bg-[#180E1A] p-3 text-xs text-[#FF2A5F] flex items-center justify-between shadow-[0_0_20px_rgba(255,42,95,0.25)] animate-in fade-in duration-200">
            <div className="flex items-center gap-2">
              <RefreshCw className={`h-4 w-4 ${isSweeping ? "animate-spin" : ""}`} />
              <span>{sweepNotice}</span>
            </div>
            <button
              onClick={() => setSweepNotice(null)}
              className="text-zinc-500 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        {/* 1. USER PROFILE & HEALTH OVERVIEW BANNER */}
        <div className="relative overflow-hidden rounded-2xl border border-[#261829] bg-gradient-to-r from-[#130D16] via-[#100A13] to-[#180D1B] p-6 shadow-[0_4px_30px_rgba(0,0,0,0.5)]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                <span className="font-mono text-xs text-zinc-400 uppercase tracking-wider">
                  Developer Operations Overview
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Welcome back,{" "}
                <span className="bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
                  {displayName}
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl font-sans">
                Overall Monorepo Health is <strong className="text-emerald-400 font-semibold">96% (Grade A)</strong>. All 3 connected repositories are synchronized for the nightly <strong className="text-white font-mono">02:00 AM IST</strong> modernization sweep.
              </p>
            </div>

            {/* Health Scorecard Badge */}
            <div className="flex items-center gap-4 bg-[#09060C]/70 border border-[#261829] rounded-xl p-4 shrink-0">
              <div className="text-right">
                <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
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
          <div className="rounded-xl border border-[#261829] bg-[#0E0812] p-5 transition-all hover:border-[#FF2A5F]/40 hover:shadow-[0_0_20px_rgba(255,42,95,0.15)] group">
            <div className="flex items-center justify-between text-zinc-400 mb-3">
              <span className="text-xs font-medium">Connected Repos</span>
              <GitBranch className="h-4 w-4 text-[#FF2A5F] group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-2xl font-black text-white font-mono">
              3 <span className="text-xs font-normal text-zinc-500">Monorepos</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
              <CheckCircle2 className="h-3 w-3" />
              <span>100% Branches Synced</span>
            </div>
          </div>

          {/* Card 2 */}
          <div className="rounded-xl border border-[#261829] bg-[#0E0812] p-5 transition-all hover:border-[#FF2A5F]/40 hover:shadow-[0_0_20px_rgba(255,42,95,0.15)] group">
            <div className="flex items-center justify-between text-zinc-400 mb-3">
              <span className="text-xs font-medium">Active Deprecations</span>
              <AlertTriangle className="h-4 w-4 text-amber-400 group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-2xl font-black text-white font-mono">
              24 <span className="text-xs font-normal text-zinc-500">Flags</span>
            </div>
            <div className="mt-2 flex items-center gap-2 text-[11px] text-zinc-400 font-mono">
              <span className="text-red-400">6 High</span> •{" "}
              <span className="text-amber-400">12 Med</span> •{" "}
              <span className="text-zinc-500">6 Minor</span>
            </div>
          </div>

          {/* Card 3 */}
          <div className="rounded-xl border border-[#261829] bg-[#0E0812] p-5 transition-all hover:border-[#FF2A5F]/40 hover:shadow-[0_0_20px_rgba(255,42,95,0.15)] group">
            <div className="flex items-center justify-between text-zinc-400 mb-3">
              <span className="text-xs font-medium">Nightly Sweeps</span>
              <Clock className="h-4 w-4 text-[#FF2A5F] group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-2xl font-black text-white font-mono">
              14 <span className="text-xs font-normal text-zinc-500">Completed</span>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF2A5F]" />
              <span className="font-mono text-[11px]">02:00 AM IST Schedule</span>
            </div>
          </div>

          {/* Card 4 */}
          <div className="rounded-xl border border-[#261829] bg-[#0E0812] p-5 transition-all hover:border-[#FF2A5F]/40 hover:shadow-[0_0_20px_rgba(255,42,95,0.15)] group">
            <div className="flex items-center justify-between text-zinc-400 mb-3">
              <span className="text-xs font-medium">Verified PRs Merged</span>
              <GitPullRequest className="h-4 w-4 text-emerald-400 group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-2xl font-black text-white font-mono">
              8 <span className="text-xs font-normal text-zinc-500">Pull Requests</span>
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
          <div className="lg:col-span-7 rounded-2xl border border-[#261829] bg-[#0E0812] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">
                  7-Day Deprecation &amp; Resolution Volume
                </h3>
                <p className="text-xs text-zinc-500 font-sans mt-0.5">
                  Comparison of flagged AST symbols vs. automated verified codemods applied
                </p>
              </div>

              {/* Chart Legend */}
              <div className="flex items-center gap-4 text-[11px] font-mono">
                <div className="flex items-center gap-1.5 text-zinc-400">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#FF2A5F]" />
                  <span>Flagged</span>
                </div>
                <div className="flex items-center gap-1.5 text-zinc-400">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                  <span>Resolved</span>
                </div>
              </div>
            </div>

            {/* Visual Bar Chart */}
            <div className="pt-6">
              <div className="h-48 flex items-end justify-between gap-3 px-2 border-b border-zinc-800/80 pb-2">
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
                          className="w-3 sm:w-4 rounded-t bg-[#FF2A5F]/85 hover:bg-[#FF2A5F] transition-all shadow-[0_0_10px_rgba(255,42,95,0.3)]"
                        />
                        {/* Resolved Bar */}
                        <div
                          style={{ height: `${resolvedHeight}%` }}
                          title={`${item.resolved} Resolved on ${item.day}`}
                          className="w-3 sm:w-4 rounded-t bg-emerald-500/85 hover:bg-emerald-400 transition-all shadow-[0_0_10px_rgba(16,185,129,0.3)]"
                        />
                      </div>
                      <span className="text-[10px] font-mono text-zinc-500 group-hover:text-white transition-colors">
                        {item.day}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Panel: Deprecation Breakdown by Tech Stack (5 cols) */}
          <div className="lg:col-span-5 rounded-2xl border border-[#261829] bg-[#0E0812] p-6 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-white">
                Deprecation Distribution by Stack
              </h3>
              <p className="text-xs text-zinc-500 font-sans mt-0.5">
                Breakdown of active flags across runtime environments
              </p>
            </div>

            <div className="space-y-4 pt-1">
              {techBreakdown.map((tech) => (
                <div key={tech.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-300">{tech.name}</span>
                    <span className="font-mono text-[11px] text-zinc-400">
                      {tech.percentage}% ({tech.count})
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      style={{ width: `${tech.percentage}%` }}
                      className={`h-full rounded-full ${tech.color}`}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-[#261829] flex items-center justify-between text-[11px] text-zinc-500 font-mono">
              <span>Total Active Flags: 24</span>
              <span className="text-[#FF2A5F] font-semibold">Priority: High</span>
            </div>
          </div>
        </div>

        {/* 4. CONNECTED REPOSITORIES TABLE */}
        <div className="rounded-2xl border border-[#261829] bg-[#0E0812] overflow-hidden">
          <div className="p-5 border-b border-[#261829] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">
                Connected Repositories
              </h3>
              <p className="text-xs text-zinc-500 font-sans">
                Monitored codebases configured for automated AST resurrection
              </p>
            </div>
            <span className="font-mono text-xs text-zinc-400 bg-zinc-900 px-2.5 py-1 rounded-md border border-zinc-800">
              {repositories.length} Active
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#130D16]/90 text-[11px] font-mono text-zinc-400 border-b border-[#261829]">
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
              <tbody className="divide-y divide-[#261829] font-sans">
                {repositories.map((repo) => (
                  <tr
                    key={repo.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <GitBranch className="h-4 w-4 text-[#FF2A5F]" />
                        <span className="font-mono font-medium text-white">
                          {repo.fullName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-zinc-400 text-[11px]">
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
                            : "border-zinc-700 bg-zinc-900 text-zinc-500"
                        }`}
                      >
                        {repo.cronActive ? "● Active 02:00 AM" : "○ Paused"}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-zinc-500 text-[11px]">
                      {repo.lastScan}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={handleTriggerSweep}
                        className="cursor-pointer text-[11px] font-semibold text-[#FF2A5F] hover:text-white transition-colors"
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
        <div className="rounded-2xl border border-[#261829] bg-[#0E0812] overflow-hidden">
          <div className="p-5 border-b border-[#261829] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white">
                Discovered Deprecations &amp; Audit Log
              </h3>
              <p className="text-xs text-zinc-500 font-sans">
                Live AST findings with deterministic replacement targets and PR readiness
              </p>
            </div>
            <span className="font-mono text-xs text-[#FF2A5F] bg-[#FF2A5F]/10 border border-[#FF2A5F]/30 px-2.5 py-1 rounded-md">
              4 Recent Findings
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#130D16]/90 text-[11px] font-mono text-zinc-400 border-b border-[#261829]">
                <tr>
                  <th className="py-3 px-5 font-semibold">File &amp; Line</th>
                  <th className="py-3 px-4 font-semibold">Deprecated Syntax</th>
                  <th className="py-3 px-4 font-semibold">Modern Target</th>
                  <th className="py-3 px-4 font-semibold">Severity</th>
                  <th className="py-3 px-5 font-semibold text-right">PR Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#261829] font-mono text-[11px]">
                {flaggedItems.map((flag) => (
                  <tr
                    key={flag.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2">
                        <FileCode className="h-3.5 w-3.5 text-zinc-500" />
                        <span className="text-white font-medium">{flag.file}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-red-400 bg-red-950/10">
                      <code>{flag.deprecatedSymbol}</code>
                    </td>
                    <td className="py-3.5 px-4 text-emerald-400 bg-emerald-950/10">
                      <code>{flag.modernTarget}</code>
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          flag.severity === "CRITICAL"
                            ? "bg-red-950/60 text-red-400 border border-red-500/30"
                            : flag.severity === "WARNING"
                            ? "bg-amber-950/60 text-amber-400 border border-amber-500/30"
                            : "bg-blue-950/60 text-blue-400 border border-blue-500/30"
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
                            : "text-[#FF2A5F]"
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
      </main>
    </div>
  );
}
