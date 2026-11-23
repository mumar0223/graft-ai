"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
} from "recharts";
import { Activity, BarChart3, Layers, PieChart as PieIcon } from "lucide-react";
import type {
  DashboardRepoComparisonPoint,
  DashboardStackBreakdownItem,
} from "@/lib/dashboard/cockpit-data";
import { buildTimeline, type DashboardActivityEvents } from "@/lib/dashboard/timeline";

interface DashboardAnalyticsGridProps {
  activity: DashboardActivityEvents;
  serverTimestamp: number;
  repoComparisonData: DashboardRepoComparisonPoint[];
  stackBreakdown: DashboardStackBreakdownItem[];
  findingTotals: {
    total: number;
    pending: number;
    patched: number;
    prOpened: number;
  };
}

export function DashboardAnalyticsGrid({
  activity,
  serverTimestamp,
  repoComparisonData,
  stackBreakdown,
  findingTotals,
}: DashboardAnalyticsGridProps) {
  const [windowDays, setWindowDays] = React.useState<7 | 14>(7);
  const [timelineMode, setTimelineMode] = React.useState<"findings" | "sweeps" | "prs">("findings");

  // Server render and first client render use UTC; after mount, group by the browser's local day.
  const [clock, setClock] = React.useState({ now: serverTimestamp, tz: 0 });
  React.useEffect(() => {
    const timer = setTimeout(() => setClock({ now: Date.now(), tz: new Date().getTimezoneOffset() }), 0);
    return () => clearTimeout(timer);
  }, [serverTimestamp]);
  const timelineData = React.useMemo(
    () => buildTimeline(activity, clock.now, clock.tz),
    [activity, clock]
  );

  const visibleTimeline = React.useMemo(
    () => (windowDays === 7 ? timelineData.slice(-7) : timelineData),
    [timelineData, windowDays]
  );

  const hasTimelineActivity = React.useMemo(
    () =>
      visibleTimeline.some(
        (d) =>
          d.findingsFlagged > 0 ||
          d.findingsResolved > 0 ||
          d.sweepsCompleted > 0 ||
          d.sweepsFailed > 0 ||
          d.prsOpened > 0
      ),
    [visibleTimeline]
  );

  const lifecyclePieData = React.useMemo(() => {
    const items = [
      { name: "Pending", value: findingTotals.pending, color: "#F59E0B" },
      { name: "Patch Ready", value: findingTotals.patched, color: "#FF2A5F" },
      { name: "PR Opened", value: findingTotals.prOpened, color: "#10B981" },
    ].filter((d) => d.value > 0);
    return items;
  }, [findingTotals]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* 1. Interactive Timeline Chart (7 cols) */}
      <div className="lg:col-span-7 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 space-y-4 flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#FF2A5F]" />
              <h3 className="text-sm font-bold text-foreground">
                {timelineMode === "findings"
                  ? "Deprecation Discovery & Resolution Activity"
                  : timelineMode === "sweeps"
                  ? "Modernization Sweep Outcomes"
                  : "Pull Requests Opened"}
              </h3>
            </div>
            <p className="text-xs text-muted-foreground font-sans mt-0.5">
              Real PostgreSQL events over the last {windowDays} days, grouped by your local day
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-lg border border-border/80 bg-secondary/50 p-0.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setTimelineMode("findings")}
                className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                  timelineMode === "findings"
                    ? "bg-[#FF2A5F] text-white font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Findings
              </button>
              <button
                type="button"
                onClick={() => setTimelineMode("sweeps")}
                className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                  timelineMode === "sweeps"
                    ? "bg-[#FF2A5F] text-white font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Sweeps
              </button>
              <button
                type="button"
                onClick={() => setTimelineMode("prs")}
                className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                  timelineMode === "prs"
                    ? "bg-[#FF2A5F] text-white font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                PRs
              </button>
            </div>

            <div className="flex items-center rounded-lg border border-border/80 bg-secondary/50 p-0.5 text-[11px] font-mono">
              {([7, 14] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setWindowDays(days)}
                  className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                    windowDays === days
                      ? "bg-white/15 text-foreground font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="relative h-60 w-full">
          {!hasTimelineActivity && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <span className="rounded-lg border border-border/70 bg-[#0E0812]/90 px-3 py-1.5 text-[11px] font-mono text-muted-foreground">
                0 {timelineMode === "findings" ? "deprecation findings" : timelineMode === "sweeps" ? "pipeline sweeps" : "pull requests"} logged in the last {windowDays} days
              </span>
            </div>
          )}
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 500, height: 240 }}>
            <AreaChart data={visibleTimeline} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="dashCrimsonGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FF2A5F" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#FF2A5F" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="dashEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#28192D" opacity={0.7} />
              <XAxis dataKey="label" stroke="#94A3B8" fontSize={10.5} tickLine={false} />
              <YAxis stroke="#94A3B8" fontSize={10.5} tickLine={false} allowDecimals={false} />
              <RechartsTooltip
                contentStyle={{
                  backgroundColor: "#140D18",
                  borderColor: "#28192D",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#F8FAFC",
                }}
              />
              {timelineMode === "findings" ? (
                <>
                  <Area
                    type="monotone"
                    dataKey="findingsFlagged"
                    name="Findings Flagged"
                    stroke="#FF2A5F"
                    strokeWidth={2.5}
                    fill="url(#dashCrimsonGrad)"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="findingsResolved"
                    name="Resolved (PR Opened)"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fill="url(#dashEmeraldGrad)"
                    isAnimationActive={false}
                  />
                </>
              ) : timelineMode === "prs" ? (
                <Area
                  type="monotone"
                  dataKey="prsOpened"
                  name="PRs Opened"
                  stroke="#FF2A5F"
                  strokeWidth={2.5}
                  fill="url(#dashCrimsonGrad)"
                  isAnimationActive={false}
                />
              ) : (
                <>
                  <Area
                    type="monotone"
                    dataKey="sweepsCompleted"
                    name="Sweeps Passed"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fill="url(#dashEmeraldGrad)"
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="sweepsFailed"
                    name="Sweeps Failed"
                    stroke="#FF2A5F"
                    strokeWidth={2.5}
                    fill="url(#dashCrimsonGrad)"
                    isAnimationActive={false}
                  />
                </>
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-border/60 text-[11px] font-mono text-muted-foreground">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#FF2A5F]" />
              {timelineMode === "findings" ? "Flagged Symbols" : timelineMode === "sweeps" ? "Failed Runs" : "PRs Opened"}
            </span>
            {timelineMode !== "prs" && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                {timelineMode === "findings" ? "Resolved (PR Opened)" : "Passed Sweeps"}
              </span>
            )}
          </div>
          <span>Synced with PostgreSQL</span>
        </div>
      </div>

      {/* 2. Findings Lifecycle Donut + Real Ecosystem Distribution (5 cols) */}
      <div className="lg:col-span-5 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 space-y-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PieIcon className="h-4 w-4 text-[#FF2A5F]" />
              <h3 className="text-sm font-bold text-foreground">
                Findings Lifecycle &amp; Ecosystem Split
              </h3>
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">
              {findingTotals.total} Total
            </span>
          </div>
          <p className="text-xs text-muted-foreground font-sans mt-0.5">
            Unique findings by state: pending, patch ready for review, and resolved by a PR
          </p>
        </div>

        {lifecyclePieData.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 180, height: 160 }}>
                <PieChart>
                  <RechartsTooltip
                    contentStyle={{
                      backgroundColor: "#140D18",
                      borderColor: "#28192D",
                      borderRadius: "10px",
                      fontSize: "11.5px",
                      color: "#F8FAFC",
                    }}
                  />
                  <Pie
                    data={lifecyclePieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={66}
                    paddingAngle={4}
                    isAnimationActive={false}
                  >
                    {lifecyclePieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2.5 text-xs font-mono">
              {lifecyclePieData.map((item) => (
                <div key={item.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-zinc-300">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.name}</span>
                  </div>
                  <span className="font-bold text-white">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border/70 bg-secondary/25 p-5 text-center text-xs font-mono text-muted-foreground">
            No deprecation findings recorded yet. Run a sweep to populate status analytics.
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            <Layers className="h-3.5 w-3.5 text-[#FF2A5F]" />
            <span>Ecosystem Distribution</span>
          </div>
          {stackBreakdown.length === 0 ? (
            <p className="text-xs text-muted-foreground">Connect a repository to track ecosystem distribution.</p>
          ) : (
            stackBreakdown.slice(0, 4).map((tech) => (
              <div key={tech.name} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{tech.name}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {tech.percentage}% ({tech.count})
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                  <div
                    style={{ width: `${tech.percentage}%`, backgroundColor: tech.color }}
                    className="h-full rounded-full transition-all"
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 3. Interactive Repository Health & Flags Comparison Bar Chart (12 cols) */}
      <div className="lg:col-span-12 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#FF2A5F]" />
              <h3 className="text-sm font-bold text-foreground">
                Repository Health Index &amp; Active Finding Density
              </h3>
            </div>
            <p className="text-xs text-muted-foreground font-sans mt-0.5">
              Compares scanned repository health score (%) against active flags &amp; outdated dependencies
            </p>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-mono text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
              Health Score (%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#FF2A5F]" />
              Total Flags
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" />
              Outdated Deps
            </span>
          </div>
        </div>

        {repoComparisonData.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 bg-secondary/25 p-8 text-center text-xs font-mono text-muted-foreground">
            No connected repositories found. Connect a GitHub repository to compare codebase health.
          </div>
        ) : (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 800, height: 224 }}>
              <BarChart data={repoComparisonData} margin={{ top: 10, right: 16, left: -14, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#28192D" opacity={0.7} />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} allowDecimals={false} />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "#140D18",
                    borderColor: "#28192D",
                    borderRadius: "10px",
                    fontSize: "12px",
                    color: "#F8FAFC",
                  }}
                  formatter={(value: unknown, name: unknown, item: unknown) => {
                    const row = (item as { payload?: DashboardRepoComparisonPoint })?.payload;
                    if (name === "Health Score" && row && !row.scanned) {
                      return ["Unscanned", "Health Score"];
                    }
                    return [String(value ?? 0), String(name ?? "")];
                  }}
                />
                <Bar
                  dataKey="healthScore"
                  name="Health Score"
                  fill="#10B981"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="totalFlags"
                  name="Total Flags"
                  fill="#FF2A5F"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="outdatedDeps"
                  name="Outdated Deps"
                  fill="#38BDF8"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

