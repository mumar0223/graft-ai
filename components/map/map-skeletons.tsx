"use client";

import * as React from "react";

export function GraphCanvasSkeleton() {
  return (
    <div
      className="relative w-full h-full flex-1 overflow-hidden select-none flex flex-col bg-[#09060C]"
      style={{
        backgroundImage: "radial-gradient(#261829 1.5px, transparent 1.5px)",
        backgroundSize: "28px 28px",
      }}
    >
      {/* Top Floating Controls Skeleton */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
        <div className="h-8 w-8 rounded-xl border border-[#28192D] bg-[#140D18] animate-pulse" />
        <div className="h-8 w-44 rounded-xl border border-[#28192D] bg-[#140D18] animate-pulse" />
        <div className="hidden sm:flex items-center gap-1.5">
          <div className="h-7 w-20 rounded-lg border border-[#28192D] bg-[#140D18] animate-pulse" />
          <div className="h-7 w-24 rounded-lg border border-[#28192D] bg-[#140D18] animate-pulse" />
        </div>
      </div>

      {/* Pulsing Skeleton Node Graph in Center */}
      <div className="flex-1 w-full h-full flex items-center justify-center relative">
        <div className="relative w-[480px] h-[360px]">
          {/* Node 1: Root */}
          <div className="absolute left-1/2 -translate-x-1/2 top-4 flex flex-col items-center gap-2">
            <div className="h-12 w-12 rounded-full border border-dashed border-[#F59E0B]/50 bg-[#F59E0B]/10 animate-pulse shadow-[0_0_20px_rgba(245,158,11,0.2)]" />
            <div className="h-3 w-16 rounded bg-[#28192D] animate-pulse" />
          </div>

          {/* Node 2: Left Child */}
          <div className="absolute left-12 top-32 flex flex-col items-center gap-2">
            <div className="h-10 w-10 rounded-full border border-dashed border-[#10B981]/50 bg-[#10B981]/10 animate-pulse shadow-[0_0_15px_rgba(16,185,129,0.2)]" />
            <div className="h-3 w-14 rounded bg-[#28192D] animate-pulse" />
          </div>

          {/* Node 3: Center Deprecated */}
          <div className="absolute left-1/2 -translate-x-1/2 top-36 flex flex-col items-center gap-2">
            <div className="h-14 w-14 rounded-full border border-dashed border-[#FF2A5F]/60 bg-[#FF2A5F]/15 animate-ping opacity-60 absolute" />
            <div className="h-14 w-14 rounded-full border-2 border-[#FF2A5F] bg-[#FF2A5F]/20 animate-pulse shadow-[0_0_25px_rgba(255,42,95,0.4)]" />
            <div className="h-3 w-20 rounded bg-[#28192D] animate-pulse" />
          </div>

          {/* Node 4: Right Child */}
          <div className="absolute right-12 top-32 flex flex-col items-center gap-2">
            <div className="h-10 w-10 rounded-full border border-dashed border-[#38BDF8]/50 bg-[#38BDF8]/10 animate-pulse shadow-[0_0_15px_rgba(56,189,248,0.2)]" />
            <div className="h-3 w-14 rounded bg-[#28192D] animate-pulse" />
          </div>

          {/* Node 5: Bottom Left */}
          <div className="absolute left-24 bottom-6 flex flex-col items-center gap-2">
            <div className="h-11 w-11 rounded-full border border-dashed border-[#FF2A5F]/50 bg-[#FF2A5F]/10 animate-pulse shadow-[0_0_15px_rgba(255,42,95,0.2)]" />
            <div className="h-3 w-14 rounded bg-[#28192D] animate-pulse" />
          </div>

          {/* Node 6: Bottom Right */}
          <div className="absolute right-24 bottom-6 flex flex-col items-center gap-2">
            <div className="h-10 w-10 rounded-full border border-dashed border-[#10B981]/50 bg-[#10B981]/10 animate-pulse shadow-[0_0_15px_rgba(16,185,129,0.2)]" />
            <div className="h-3 w-14 rounded bg-[#28192D] animate-pulse" />
          </div>
        </div>
      </div>

      {/* Floating Legend Skeleton */}
      <div className="absolute bottom-4 left-4 z-20 h-9 w-28 rounded-xl border border-[#28192D] bg-[#140D18] animate-pulse" />

      {/* Zoom Bar Skeleton */}
      <div className="absolute bottom-4 right-4 z-20 h-9 w-24 rounded-xl border border-[#28192D] bg-[#140D18] animate-pulse" />
    </div>
  );
}

export function FileTreeSkeleton() {
  return (
    <div className="w-full h-full flex-1 flex flex-col select-none bg-transparent overflow-hidden">
      {/* Top Search Row Skeleton */}
      <div className="p-4 border-b border-[#261829] shrink-0 flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl border border-[#28192D] bg-[#140D18] animate-pulse" />
        <div className="h-10 flex-1 max-w-xl rounded-xl border border-[#28192D] bg-[#140D18] animate-pulse" />
      </div>

      {/* Rows of Tree Skeletons */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {[
          { depth: 0, w: "w-28" },
          { depth: 1, w: "w-36" },
          { depth: 2, w: "w-48" },
          { depth: 2, w: "w-44" },
          { depth: 1, w: "w-32" },
          { depth: 2, w: "w-52" },
          { depth: 2, w: "w-40" },
          { depth: 0, w: "w-24" },
          { depth: 0, w: "w-30" },
        ].map((item, idx) => (
          <div
            key={idx}
            style={{ paddingLeft: `${item.depth * 20 + 8}px` }}
            className="flex items-center gap-3 py-1"
          >
            <div className="h-3.5 w-3.5 rounded bg-[#28192D] animate-pulse shrink-0" />
            <div className={`h-3.5 ${item.w} rounded bg-[#1A0E1B] animate-pulse`} />
          </div>
        ))}
      </div>
    </div>
  );
}

