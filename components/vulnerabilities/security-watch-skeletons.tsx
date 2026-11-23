import * as React from "react";
import { SkeletonBar } from "@/components/dashboard/pipeline-skeletons";

/**
 * Route loading screens for Security Watch. Containers reuse the real page's
 * classes (SecurityWatchHub, SecurityNewsMarquee, RepoVulnerabilityDetail) so the
 * real content fills in place without a layout shift.
 */

function NewsCardSkeleton() {
  return (
    <div className="w-[265px] sm:w-[285px] shrink-0 rounded-xl border border-[#28192D] bg-[#0E0812]/95 overflow-hidden flex flex-col justify-between">
      <div>
        <div className="aspect-[1.9/1] w-full bg-gradient-to-br from-[#1A0E1B] via-[#120A16] to-[#09060C] border-b border-[#28192D] animate-pulse" />
        <div className="p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <SkeletonBar className="h-2.5 w-24" />
            <SkeletonBar className="h-2.5 w-16" />
          </div>
          <SkeletonBar className="h-3 w-full" />
          <SkeletonBar className="h-3 w-4/5" />
          <SkeletonBar className="h-2.5 w-full" />
          <SkeletonBar className="h-2.5 w-3/4" />
        </div>
      </div>
      <div className="px-3.5 pb-3 pt-2 border-t border-white/5 flex items-center justify-between gap-2">
        <SkeletonBar className="h-2.5 w-20" />
        <SkeletonBar className="h-2.5 w-16" />
      </div>
    </div>
  );
}

function NewsFeedSkeleton() {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SkeletonBar className="h-4 w-72" />
        <SkeletonBar className="h-3 w-48" />
      </div>
      <div className="relative w-full overflow-hidden py-1">
        <div className="flex gap-3.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <NewsCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

function RepoRowSkeleton() {
  return (
    <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="space-y-2 min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <SkeletonBar className="h-4 w-4 rounded-sm" />
          <SkeletonBar className="h-4 w-64" />
          <SkeletonBar className="h-5 w-20" />
          <SkeletonBar className="h-5 w-48 rounded-full" />
        </div>
        <SkeletonBar className="h-3 w-[26rem] max-w-full" />
      </div>
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="h-[34px] w-[104px] rounded-xl border border-border/80 bg-secondary/60" />
        <div className="h-[34px] w-[160px] rounded-xl border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 animate-pulse" />
      </div>
    </div>
  );
}

/** /dashboard/vulnerabilities */
export function SecurityWatchHubSkeleton() {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8">
        <div className="w-full max-w-6xl mx-auto space-y-6" aria-hidden>
          {/* Header Banner */}
          <div className="rounded-2xl border border-border/70 bg-card/80 backdrop-blur-2xl p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5">
              <SkeletonBar className="h-3 w-80 max-w-full" />
              <SkeletonBar className="h-8 w-[26rem] max-w-full" />
              <SkeletonBar className="h-3.5 w-[34rem] max-w-full" />
              <SkeletonBar className="h-3.5 w-[24rem] max-w-full" />
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <div className="h-[38px] w-[190px] rounded-xl border border-crimson/40 bg-crimson/20 animate-pulse" />
              <div className="h-[38px] w-[96px] rounded-xl border border-border/80 bg-secondary/60" />
            </div>
          </div>

          {/* Global Security Counters */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-5">
                <div className="flex items-center justify-between mb-2">
                  <SkeletonBar className="h-3 w-36" />
                  <SkeletonBar className="h-4 w-4 rounded-sm" />
                </div>
                <SkeletonBar className="h-7 w-14" />
                <SkeletonBar className="mt-2 h-3 w-32" />
              </div>
            ))}
          </div>

          <NewsFeedSkeleton />

          {/* Repositories Ranked List */}
          <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl overflow-hidden shadow-lg">
            <div className="p-5 border-b border-border/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {["w-[72px]", "w-[84px]", "w-[124px]", "w-[118px]"].map((w) => (
                  <div key={w} className={`h-[26px] ${w} rounded-lg border border-border/70 bg-secondary/40`} />
                ))}
              </div>
              <div className="h-8 w-[180px] rounded-lg border border-border/80 bg-secondary/50" />
            </div>
            <div className="divide-y divide-border/60">
              {[0, 1, 2].map((i) => (
                <RepoRowSkeleton key={i} />
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/** /dashboard/vulnerabilities/[repoId] */
export function RepoVulnerabilityDetailSkeleton() {
  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8">
        <div className="w-full max-w-6xl mx-auto space-y-6" aria-hidden>
          {/* Header Breadcrumb + Controls */}
          <div className="rounded-2xl border border-border/70 bg-card/80 backdrop-blur-2xl p-6 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SkeletonBar className="h-3 w-40" />
              <div className="h-[34px] w-[160px] rounded-xl border border-border/80 bg-secondary/60" />
            </div>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <SkeletonBar className="h-4 w-4 rounded-sm" />
                  <SkeletonBar className="h-7 w-80 max-w-full" />
                  <SkeletonBar className="h-5 w-20" />
                </div>
                <SkeletonBar className="h-3 w-64" />
              </div>
              <div className="h-[62px] w-[108px] rounded-xl border border-border/70 bg-secondary/40 animate-pulse shrink-0" />
            </div>
          </div>

          {/* Metric Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="rounded-xl border border-border/70 bg-card/75 p-4">
                <SkeletonBar className="h-3 w-28" />
                <SkeletonBar className="mt-2 h-7 w-24" />
                <SkeletonBar className="mt-2 h-3 w-36" />
              </div>
            ))}
          </div>

          <NewsFeedSkeleton />

          {/* Package Security & Code Impact Inventory */}
          <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl overflow-hidden shadow-lg">
            <div className="p-5 border-b border-border/70 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1.5">
                <SkeletonBar className="h-4 w-80 max-w-full" />
                <SkeletonBar className="h-3 w-[26rem] max-w-full" />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {["w-[38px]", "w-[104px]", "w-[66px]", "w-[86px]", "w-[150px]", "w-[50px]"].map((w) => (
                  <div key={w} className={`h-[25px] ${w} rounded-lg border border-border/70 bg-secondary/40`} />
                ))}
              </div>
            </div>
            <div className="divide-y divide-border/60">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <SkeletonBar className="mt-0.5 h-4 w-4 rounded-sm" />
                    <div className="space-y-2">
                      <SkeletonBar className="h-3.5 w-48" />
                      <SkeletonBar className="h-3 w-72 max-w-full" />
                    </div>
                  </div>
                  <SkeletonBar className="h-6 w-28 rounded-lg shrink-0" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
