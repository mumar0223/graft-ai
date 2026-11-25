import * as React from "react";

/**
 * Loading skeletons for the automations card and the full pipeline page. Every
 * container reuses the real component's border, radius, background, padding, and
 * size; only text, icons, and badges become muted pulsing blocks, so content
 * fills in place without a layout shift.
 */

export function SkeletonBar({ className = "" }: { className?: string }) {
  return <span className={`block animate-pulse rounded bg-white/[0.06] ${className}`} />;
}

const STAGE_ROWS = [1, 2, 3, 4, 5];

/** Stage list + inspector inside the automations pipeline card. */
export function PipelineCardStageRowsSkeleton() {
  return (
    <>
      <div className="space-y-2" aria-hidden>
        {STAGE_ROWS.map((id) => (
          <div
            key={id}
            className="rounded-xl border p-2.5 flex items-center justify-between gap-3 border-border/70 bg-secondary/40"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-7 w-7 rounded-lg border border-border/60 bg-secondary/50 shrink-0 animate-pulse" />
              <div className="min-w-0 space-y-1.5">
                <SkeletonBar className="h-3 w-36" />
                <SkeletonBar className="h-2.5 w-48" />
              </div>
            </div>
            <SkeletonBar className="h-4 w-14 rounded-full shrink-0" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-border/70 bg-secondary/40 p-3 space-y-2.5" aria-hidden>
        <div className="flex items-center justify-between gap-2">
          <SkeletonBar className="h-3.5 w-44" />
          <SkeletonBar className="h-3 w-16" />
        </div>
        <div className="space-y-1.5">
          <SkeletonBar className="h-2.5 w-24" />
          <div className="flex flex-wrap gap-1">
            <SkeletonBar className="h-4 w-24 rounded-md" />
            <SkeletonBar className="h-4 w-20 rounded-md" />
          </div>
        </div>
        <div className="space-y-1 pt-1">
          <SkeletonBar className="h-2.5 w-36" />
          <div className="p-2 rounded-lg border border-border/70 bg-background/80 space-y-1.5">
            <SkeletonBar className="h-2.5 w-full" />
            <SkeletonBar className="h-2.5 w-4/5" />
          </div>
        </div>
        <div className="pt-1">
          <div className="w-full h-[30px] rounded-lg border border-border/70 bg-card/75" />
        </div>
      </div>
    </>
  );
}

/** The whole sticky automations pipeline card, used by the route loading screen. */
export function PipelineCardSkeleton() {
  return (
    <div className="sticky top-6 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 shadow-2xl space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-border/60">
        <div className="space-y-1.5 min-w-0">
          <SkeletonBar className="h-2.5 w-40" />
          <SkeletonBar className="h-3 w-48" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-[26px] w-[26px] rounded-lg border border-border/70 bg-secondary/60" />
          <div className="h-[30px] w-[92px] rounded-xl border border-crimson/40 bg-crimson/20 animate-pulse" />
        </div>
      </div>
      <PipelineCardStageRowsSkeleton />
    </div>
  );
}

/** Two-column stage list + diagnostics panel of the full pipeline page. */
export function PipelineFullGridSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start" aria-hidden>
      <div className="lg:col-span-5 space-y-3">
        <SkeletonBar className="h-3 w-44 mb-1" />
        {STAGE_ROWS.map((id) => (
          <div
            key={id}
            className="rounded-2xl border p-4 flex items-center justify-between gap-3 border-border/70 bg-card/75"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-xl border border-border/60 bg-secondary/50 shrink-0 animate-pulse" />
              <div className="min-w-0 space-y-1.5">
                <SkeletonBar className="h-2.5 w-14" />
                <SkeletonBar className="h-3.5 w-44" />
                <SkeletonBar className="h-2.5 w-52" />
              </div>
            </div>
            <SkeletonBar className="h-4 w-16 rounded-full shrink-0" />
          </div>
        ))}
      </div>

      <div className="lg:col-span-7 space-y-6">
        <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 shadow-2xl space-y-6">
          <div className="space-y-2 border-b border-border/60 pb-4">
            <SkeletonBar className="h-2.5 w-36" />
            <SkeletonBar className="h-5 w-72" />
            <SkeletonBar className="h-3 w-full max-w-md" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="rounded-xl border border-border/60 bg-secondary/50 p-3 space-y-2">
                <SkeletonBar className="h-2.5 w-20" />
                <SkeletonBar className="h-4 w-16" />
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <SkeletonBar className="h-3 w-32" />
            <div className="flex flex-wrap gap-2">
              <SkeletonBar className="h-6 w-32 rounded-lg" />
              <SkeletonBar className="h-6 w-28 rounded-lg" />
              <SkeletonBar className="h-6 w-36 rounded-lg" />
            </div>
          </div>
          <div className="space-y-2">
            <SkeletonBar className="h-3 w-56" />
            <div className="p-4 rounded-xl border border-border/70 bg-background/80 space-y-2">
              <SkeletonBar className="h-3 w-full" />
              <SkeletonBar className="h-3 w-5/6" />
              <SkeletonBar className="h-3 w-2/3" />
            </div>
          </div>
          <div className="pt-2">
            <div className="w-full h-[42px] rounded-xl border border-crimson/40 bg-crimson/20 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Route loading screen for /dashboard/automations. */
export function AutomationsMainSkeleton() {
  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 bg-transparent">
      <div className="w-full max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-2">
            <SkeletonBar className="h-2.5 w-36" />
            <SkeletonBar className="h-8 w-96 max-w-full" />
            <SkeletonBar className="h-3.5 w-[28rem] max-w-full" />
          </div>
          <div className="h-[38px] w-[230px] rounded-xl border border-border/70 bg-card/75" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="w-full h-11 rounded-xl border border-border/80 bg-card/75" />
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border p-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-border/70 bg-card/75"
                >
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-xl border border-border/70 bg-secondary/60 shrink-0 animate-pulse" />
                      <div className="space-y-1.5">
                        <SkeletonBar className="h-3.5 w-44" />
                        <SkeletonBar className="h-2.5 w-28" />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <SkeletonBar className="h-4 w-28 rounded-full" />
                      <SkeletonBar className="h-4 w-20 rounded-md" />
                    </div>
                    <SkeletonBar className="h-3.5 w-72 max-w-full" />
                  </div>
                  <div className="h-[34px] w-[190px] rounded-xl border border-border/70 bg-secondary/60 shrink-0" />
                </div>
              ))}
            </div>
          </div>
          <div className="lg:col-span-5">
            <PipelineCardSkeleton />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Route loading screen for /dashboard/automations/pipeline. */
export function AutomationsPipelineSkeleton() {
  return (
    <div className="flex-1 w-full overflow-y-auto px-6 lg:px-10 py-8 bg-transparent">
      <div className="w-full max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-2">
            <SkeletonBar className="h-3 w-36 mb-2" />
            <SkeletonBar className="h-2.5 w-28" />
            <SkeletonBar className="h-8 w-[30rem] max-w-full" />
            <SkeletonBar className="h-3.5 w-96 max-w-full" />
          </div>
          <div className="h-[42px] w-[210px] rounded-xl border border-crimson/40 bg-crimson/20 animate-pulse" />
        </div>

        <div className="p-4 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl border border-crimson/40 bg-crimson/15 shrink-0 animate-pulse" />
            <div className="space-y-1.5">
              <SkeletonBar className="h-3.5 w-56" />
              <SkeletonBar className="h-3 w-32" />
              <SkeletonBar className="h-3.5 w-72 max-w-full" />
            </div>
          </div>
          <SkeletonBar className="h-6 w-44 rounded-full" />
        </div>

        <PipelineFullGridSkeleton />
      </div>
    </div>
  );
}
