import * as React from "react";
import { SkeletonBar } from "./pipeline-skeletons";

/**
 * Route loading screens for Connect Repos, the Codebase Map grid, Migration Studio,
 * and the Migration review (code diff) page. Every container copies the real view's
 * classes (ConnectReposView, CodebaseMapCockpit grid, MigrationMainView,
 * MigrationReviewView) so content fills in place without a layout shift.
 */

/* ------------------------------------------------------------------ */
/* Shared: repository list card used by the Map grid and Migration Studio */
/* ------------------------------------------------------------------ */

function RepoListCardSkeleton({ badges }: { badges: string[] }) {
  return (
    <div className="rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-border/70 bg-card/75 backdrop-blur-xl">
      <div className="space-y-2 min-w-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg border border-border/70 bg-secondary/60 shrink-0 animate-pulse" />
          <div className="space-y-1.5">
            <SkeletonBar className="h-3.5 w-52" />
            <SkeletonBar className="h-2.5 w-28" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {badges.map((w) => (
            <div key={w} className={`h-[22px] ${w} rounded-md border border-border/60 bg-secondary/50`} />
          ))}
        </div>
      </div>
      <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0">
        <SkeletonBar className="h-6 w-24 rounded-full" />
        <div className="h-[30px] w-[112px] rounded-xl border border-border/70 bg-secondary/60" />
      </div>
    </div>
  );
}

function PageHeaderSkeleton({ titleWidth, action }: { titleWidth: string; action: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
      <div className="space-y-2">
        <SkeletonBar className="h-2.5 w-36" />
        <SkeletonBar className={`h-8 ${titleWidth} max-w-full`} />
        <SkeletonBar className="h-3.5 w-[30rem] max-w-full" />
      </div>
      <div className={`h-[34px] ${action} rounded-xl border border-border/70 bg-card/75`} />
    </div>
  );
}

function StatTileSkeleton() {
  return (
    <div className="rounded-xl border border-border/60 bg-secondary/50 p-3 space-y-2">
      <SkeletonBar className="h-2.5 w-20" />
      <SkeletonBar className="h-5 w-12" />
      <SkeletonBar className="h-2.5 w-24" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* /dashboard/connect                                                  */
/* ------------------------------------------------------------------ */

export function ConnectReposSkeleton() {
  return (
    <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 bg-transparent">
      <div className="w-full max-w-6xl mx-auto space-y-6" aria-hidden>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <SkeletonBar className="h-7 w-72" />
            <SkeletonBar className="h-3 w-80 max-w-full" />
          </div>
          <div className="flex items-center gap-3">
            <div className="h-[38px] w-[150px] rounded-xl border border-border/60 bg-secondary/30" />
            <div className="h-[38px] w-[170px] rounded-xl border border-crimson/40 bg-crimson/20 animate-pulse" />
          </div>
        </div>

        <div className="space-y-4 w-full">
          <div className="w-full h-12 rounded-2xl border border-border/80 bg-card/75" />
          <div className="space-y-3 w-full">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full shadow-md"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-11 w-11 shrink-0 rounded-xl border border-border/70 bg-secondary/60 animate-pulse" />
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <SkeletonBar className="h-4 w-44" />
                      <SkeletonBar className="h-4 w-12" />
                      <SkeletonBar className="h-3 w-20" />
                    </div>
                    <SkeletonBar className="h-3 w-56" />
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="h-[30px] w-[72px] rounded-xl border border-border/70 bg-secondary/60" />
                  <SkeletonBar className="h-5 w-[84px]" />
                  <div className="h-7 w-12 rounded-full bg-neutral-800 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* /dashboard/codebase-map (repository grid)                           */
/* ------------------------------------------------------------------ */

export function CodebaseMapGridSkeleton() {
  return (
    <div className="flex-1 flex flex-col h-full overflow-y-auto bg-transparent p-6 lg:p-8 space-y-6" aria-hidden>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-6">
        <div className="space-y-2">
          <SkeletonBar className="h-2.5 w-36" />
          <SkeletonBar className="h-7 w-80 max-w-full" />
          <SkeletonBar className="h-3 w-[28rem] max-w-full" />
        </div>
        <div className="h-[34px] w-[240px] rounded-xl border border-border/70 bg-card/75" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="w-full h-11 rounded-xl border border-border/80 bg-card/75" />
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <RepoListCardSkeleton key={i} badges={["w-[82px]", "w-[66px]", "w-[86px]"]} />
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 sticky top-6">
          <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 shadow-2xl space-y-6">
            <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-4">
              <div className="space-y-2">
                <SkeletonBar className="h-2.5 w-32" />
                <SkeletonBar className="h-4 w-56" />
                <SkeletonBar className="h-3 w-40" />
              </div>
              <SkeletonBar className="h-6 w-14 rounded-full" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <StatTileSkeleton key={i} />
              ))}
            </div>
            <div className="space-y-3 rounded-xl border border-border/60 bg-secondary/50 p-3.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center justify-between">
                  <SkeletonBar className="h-3 w-36" />
                  <SkeletonBar className="h-3 w-28" />
                </div>
              ))}
            </div>
            <div className="w-full h-[42px] rounded-xl border border-crimson/40 bg-crimson/20 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* /dashboard/migration-studio                                         */
/* ------------------------------------------------------------------ */

export function MigrationStudioSkeleton() {
  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 bg-transparent">
      <div className="w-full max-w-7xl mx-auto space-y-6" aria-hidden>
        <PageHeaderSkeleton titleWidth="w-[26rem]" action="w-[190px]" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="w-full h-11 rounded-xl border border-border/80 bg-card/75" />
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <RepoListCardSkeleton key={i} badges={["w-[124px]", "w-[96px]"]} />
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 sticky top-6">
            <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 shadow-2xl space-y-6">
              <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-4">
                <div className="space-y-2 min-w-0">
                  <SkeletonBar className="h-2.5 w-32" />
                  <SkeletonBar className="h-4 w-56" />
                  <SkeletonBar className="h-3 w-64" />
                </div>
                <SkeletonBar className="h-6 w-20 rounded-full shrink-0" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[0, 1, 2].map((i) => (
                  <StatTileSkeleton key={i} />
                ))}
              </div>
              <div className="space-y-3 rounded-xl border border-border/60 bg-secondary/40 p-4">
                <SkeletonBar className="h-3.5 w-56" />
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center justify-between">
                    <SkeletonBar className="h-3 w-32" />
                    <SkeletonBar className="h-3 w-40" />
                  </div>
                ))}
              </div>
              <div className="pt-2">
                <div className="w-full h-[42px] rounded-xl border border-crimson/40 bg-crimson/20 animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* /dashboard/migration-studio/review (code diff)                      */
/* ------------------------------------------------------------------ */

const DIFF_LINE_WIDTHS = ["w-2/3", "w-1/2", "w-3/4", "w-1/3", "w-4/5", "w-2/5", "w-3/5", "w-1/2"];

export function MigrationReviewSkeleton() {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent" aria-hidden>
      {/* Action bar on the canvas */}
      <div className="px-6 pt-4 pb-3 flex flex-wrap items-center justify-between gap-4 shrink-0 bg-transparent">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg border border-border/70 bg-card/75" />
          <SkeletonBar className="h-3 w-44" />
          <SkeletonBar className="h-3 w-28" />
        </div>
        <div className="flex-1 max-w-sm hidden md:block">
          <div className="w-full h-8.5 rounded-lg border border-border/80 bg-card/75" />
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="h-[30px] w-[150px] rounded-lg border border-border/70 bg-card/75" />
          <div className="h-[30px] w-[190px] rounded-lg border border-crimson/40 bg-crimson/20 animate-pulse" />
        </div>
      </div>

      {/* Code box + Changed Files explorer */}
      <div className="flex-1 flex overflow-hidden px-6 pb-4 relative min-h-0">
        <div className="flex-1 flex flex-col h-full overflow-hidden rounded-lg border border-border/70 bg-card/85 backdrop-blur-xl shadow-2xl min-w-0">
          <div className="h-10 border-b border-border/70 bg-secondary/50 px-4 flex items-center justify-between gap-3 shrink-0">
            <SkeletonBar className="h-3 w-56" />
            <SkeletonBar className="h-3 w-40" />
          </div>
          <div className="flex-1 overflow-hidden">
            {Array.from({ length: 22 }, (_, i) => (
              <div key={i} className="grid grid-cols-2">
                <div className="flex items-center pr-3 border-r border-[#1F1424]">
                  <div className="w-12 h-6 bg-black/20 shrink-0" />
                  <SkeletonBar className={`ml-3 h-2.5 ${DIFF_LINE_WIDTHS[i % DIFF_LINE_WIDTHS.length]}`} />
                </div>
                <div className="flex items-center pr-3">
                  <div className="w-12 h-6 bg-black/20 shrink-0" />
                  <SkeletonBar className={`ml-3 h-2.5 ${DIFF_LINE_WIDTHS[(i + 3) % DIFF_LINE_WIDTHS.length]}`} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <aside className="border border-[#261829] bg-[#0E0812] h-full flex flex-col shrink-0 rounded-lg overflow-hidden shadow-2xl w-[300px] min-w-[300px] ml-4">
          <div className="h-10 border-b border-[#261829] px-3.5 flex items-center justify-between shrink-0 bg-[#120A15]">
            <SkeletonBar className="h-3 w-32" />
            <SkeletonBar className="h-2.5 w-14" />
          </div>
          <div className="p-2 border-b border-[#261829] shrink-0">
            <div className="w-full h-8 rounded-lg border border-[#28192D] bg-[#140D18]" />
          </div>
          <div className="flex-1 p-2.5 space-y-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-2" style={{ paddingLeft: `${(i % 3) * 12}px` }}>
                <SkeletonBar className="h-3.5 w-3.5 rounded-sm" />
                <SkeletonBar className="h-3 w-36" />
              </div>
            ))}
          </div>
          <div className="p-3 border-t border-[#261829] bg-[#120A15] space-y-2 shrink-0">
            <div className="flex items-center justify-between">
              <SkeletonBar className="h-3 w-20" />
              <SkeletonBar className="h-3 w-28" />
            </div>
            <div className="flex items-center justify-between">
              <SkeletonBar className="h-3 w-14" />
              <SkeletonBar className="h-3 w-12" />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* /dashboard (DashboardCockpit)                                       */
/* ------------------------------------------------------------------ */

function PanelCardSkeleton({ span, rows }: { span: string; rows: number }) {
  return (
    <div className={`${span} rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 space-y-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <SkeletonBar className="h-4 w-48" />
          <SkeletonBar className="h-3 w-64 max-w-full" />
        </div>
        <SkeletonBar className="h-6 w-16 rounded-md" />
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="space-y-1">
            <div className="flex items-center justify-between">
              <SkeletonBar className="h-3 w-40" />
              <SkeletonBar className="h-3 w-24" />
            </div>
            <SkeletonBar className="h-1.5 w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 pb-8">
        <div className="w-full max-w-6xl mx-auto space-y-7" aria-hidden>
          {/* Executive overview banner */}
          <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-2xl p-6 shadow-xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2.5">
                <SkeletonBar className="h-3 w-56" />
                <SkeletonBar className="h-8 w-80 max-w-full" />
                <SkeletonBar className="h-3.5 w-[34rem] max-w-full" />
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <div className="h-[34px] w-[132px] rounded-xl border border-crimson/40 bg-crimson/20 animate-pulse" />
                  <div className="h-[34px] w-[160px] rounded-xl border border-border/80 bg-secondary/60" />
                  <div className="h-[34px] w-[136px] rounded-xl border border-border/70 bg-secondary/40" />
                </div>
              </div>
              <div className="flex items-center gap-4 bg-secondary/40 border border-border/70 rounded-xl p-4 shrink-0">
                <div className="space-y-1.5 text-right">
                  <SkeletonBar className="h-2.5 w-20 ml-auto" />
                  <SkeletonBar className="h-8 w-16 ml-auto" />
                  <SkeletonBar className="h-2.5 w-14 ml-auto" />
                </div>
                <div className="h-12 w-12 rounded-xl border border-emerald-500/30 bg-emerald-500/10 animate-pulse" />
              </div>
            </div>
          </div>

          {/* Live pipeline carousel */}
          <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-3">
              <SkeletonBar className="h-4 w-60" />
              <SkeletonBar className="h-4 w-24 rounded-full" />
            </div>
            <div className="rounded-xl border p-4 sm:p-5 space-y-4 border-border/70 bg-[#0E0913]/85">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl border border-border/70 bg-secondary/50 animate-pulse" />
                  <div className="space-y-1.5">
                    <SkeletonBar className="h-4 w-64" />
                    <SkeletonBar className="h-3 w-48" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <SkeletonBar className="h-6 w-20 rounded-lg" />
                  <SkeletonBar className="h-6 w-24 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="rounded-lg border px-2.5 py-2 border-border/50 bg-secondary/30 space-y-1.5">
                    <SkeletonBar className="h-2.5 w-12" />
                    <SkeletonBar className="h-3 w-24" />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Four telemetry cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-5">
                <div className="flex items-center justify-between mb-2.5">
                  <SkeletonBar className="h-3 w-32" />
                  <SkeletonBar className="h-4 w-4 rounded-sm" />
                </div>
                <SkeletonBar className="h-7 w-20" />
                <SkeletonBar className="mt-2.5 h-3 w-40" />
              </div>
            ))}
          </div>

          {/* Compact link tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-border/60 bg-card/55 px-4 py-3 flex items-center justify-between">
                <SkeletonBar className="h-3 w-24" />
                <SkeletonBar className="h-3 w-6" />
              </div>
            ))}
          </div>

          {/* Operations panels */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <PanelCardSkeleton span="lg:col-span-7" rows={5} />
            <PanelCardSkeleton span="lg:col-span-5" rows={4} />
            <PanelCardSkeleton span="lg:col-span-7" rows={3} />
            <PanelCardSkeleton span="lg:col-span-5" rows={3} />
          </div>

          {/* Security watch card and charts (below the fold) */}
          <div className="rounded-2xl border border-[#28192D] bg-card/80 backdrop-blur-xl p-5 shadow-lg space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl border border-border/70 bg-secondary/50 animate-pulse" />
                <div className="space-y-1.5">
                  <SkeletonBar className="h-4 w-72 max-w-full" />
                  <SkeletonBar className="h-3 w-96 max-w-full" />
                </div>
              </div>
              <div className="h-[30px] w-[168px] rounded-xl border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 animate-pulse" />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="rounded-xl border border-border/60 bg-secondary/35 p-3 space-y-2">
                  <SkeletonBar className="h-2.5 w-28" />
                  <SkeletonBar className="h-5 w-24" />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 space-y-4">
              <SkeletonBar className="h-4 w-72" />
              <div className="h-60 w-full rounded-lg bg-white/[0.03] animate-pulse" />
            </div>
            <div className="lg:col-span-5 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 space-y-4">
              <SkeletonBar className="h-4 w-64" />
              <div className="h-40 w-full rounded-lg bg-white/[0.03] animate-pulse" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* /dashboard/profile (ProfileMainView)                                */
/* ------------------------------------------------------------------ */

function FormFieldSkeleton() {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <SkeletonBar className="h-3 w-28" />
        <SkeletonBar className="h-2.5 w-14" />
      </div>
      <div className="w-full h-[38px] rounded-xl border border-border/40 bg-secondary/20" />
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8">
        <div className="w-full max-w-7xl mx-auto space-y-8" aria-hidden>
          <div className="space-y-2">
            <SkeletonBar className="h-2.5 w-52" />
            <SkeletonBar className="h-9 w-72" />
            <SkeletonBar className="h-3.5 w-[30rem] max-w-full" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-6">
              {/* Avatar card */}
              <div className="p-6 rounded-2xl bg-card border border-border/60 shadow-xl relative overflow-hidden flex flex-col items-center text-center">
                <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-crimson/80 to-transparent" />
                <div className="w-36 h-36 rounded-2xl border-2 border-crimson/50 bg-secondary/40 animate-pulse" />
                <SkeletonBar className="mt-4 h-5 w-40" />
                <SkeletonBar className="mt-1.5 h-3 w-48" />
                <SkeletonBar className="mt-3 h-6 w-40 rounded-full" />
                <div className="w-full mt-6 space-y-2">
                  <div className="w-full h-[38px] rounded-xl border border-border/80 bg-secondary/50" />
                  <div className="w-full h-[38px] rounded-xl border border-border/80 bg-secondary/30" />
                </div>
              </div>

              {/* Account summary card */}
              <div className="p-6 rounded-2xl bg-card border border-border/60 shadow-lg">
                <SkeletonBar className="h-3 w-36 mb-4" />
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="flex items-center justify-between py-2 border-b border-border/40">
                      <SkeletonBar className="h-3 w-28" />
                      <SkeletonBar className="h-3 w-8" />
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-2">
                    <SkeletonBar className="h-3 w-14" />
                    <SkeletonBar className="h-3 w-20" />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-6">
              {/* Personal information card */}
              <div className="p-6 rounded-2xl bg-card border border-border/60 shadow-xl">
                <div className="flex items-center justify-between mb-6">
                  <div className="space-y-1.5">
                    <SkeletonBar className="h-4 w-48" />
                    <SkeletonBar className="h-3 w-72 max-w-full" />
                  </div>
                  <SkeletonBar className="h-6 w-20 rounded-full" />
                </div>
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {[0, 1, 2, 3].map((i) => (
                      <FormFieldSkeleton key={i} />
                    ))}
                  </div>
                  <div className="pt-2 flex items-center justify-end border-t border-border/40">
                    <div className="mt-2 h-[38px] w-[130px] rounded-xl border border-border/80 bg-secondary" />
                  </div>
                </div>
              </div>

              {/* GitHub integration card */}
              <div className="p-6 rounded-2xl bg-card border border-border/60 shadow-lg">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-secondary border border-border/60 animate-pulse" />
                    <div className="space-y-1.5">
                      <SkeletonBar className="h-3.5 w-36" />
                      <SkeletonBar className="h-3 w-52" />
                    </div>
                  </div>
                  <SkeletonBar className="h-6 w-24 rounded-full" />
                </div>
                <SkeletonBar className="h-3 w-full" />
                <SkeletonBar className="mt-1.5 h-3 w-3/4" />
                <div className="mt-4 pt-4 border-t border-border/40 flex items-center justify-end">
                  <SkeletonBar className="h-3 w-48" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* /dashboard/settings (SettingsMainView)                              */
/* ------------------------------------------------------------------ */

export function SettingsSkeleton() {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8">
        <div className="w-full max-w-6xl mx-auto space-y-8" aria-hidden>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/40">
            <div className="space-y-2 pb-1">
              <SkeletonBar className="h-2.5 w-44" />
              <SkeletonBar className="h-9 w-[26rem] max-w-full" />
              <SkeletonBar className="h-3.5 w-[32rem] max-w-full" />
            </div>
            <div className="h-[34px] w-[146px] rounded-xl border border-border/80 bg-secondary/50" />
          </div>

          <div className="space-y-4">
            <SkeletonBar className="h-4 w-72" />
            <SkeletonBar className="h-3 w-[30rem] max-w-full" />
            <div className="space-y-3.5 pt-1">
              {[0, 1, 2].map((i) => (
                <div key={i} className="p-5 rounded-2xl bg-card border border-border/60 shadow-md flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <div className="h-8 w-8 rounded-xl bg-secondary border border-border/60 mt-0.5 shrink-0 animate-pulse" />
                    <div className="flex-1 min-w-0 space-y-2">
                      <SkeletonBar className="h-3.5 w-80 max-w-full" />
                      <SkeletonBar className="h-3 w-[28rem] max-w-full" />
                      <div className="mt-2 p-2.5 rounded-lg border border-border/40 bg-secondary/40 space-y-1.5">
                        <SkeletonBar className="h-2.5 w-full" />
                        <SkeletonBar className="h-2.5 w-4/5" />
                      </div>
                    </div>
                  </div>
                  <div className="h-6 w-11 rounded-full bg-neutral-800 shrink-0 animate-pulse" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}