"use client";

import { useSearchParams } from "next/navigation";
import { CodebaseMapGridSkeleton } from "@/components/dashboard/page-skeletons";
import { GraphCanvasSkeleton } from "@/components/map/map-skeletons";

/**
 * /dashboard/codebase-map has two modes: the repository grid, and the canvas for
 * ?repo=<id>. Show the skeleton for the mode being opened.
 */
export default function CodebaseMapLoading() {
  const searchParams = useSearchParams();
  if (searchParams.get("repo")) {
    return (
      <div className="flex-1 flex h-full overflow-hidden bg-transparent">
        <GraphCanvasSkeleton />
      </div>
    );
  }
  return <CodebaseMapGridSkeleton />;
}
