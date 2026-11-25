import { NextRequest } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { isStaleRun, STALE_RUN_ERROR } from "@/lib/automation/pipeline-stages";
import { logSafeError } from "@/lib/http/safe-error";

export const dynamic = "force-dynamic";

/** The run fields the live pipeline carousel reads. */
const CAROUSEL_JOB_SELECT = {
  id: true,
  repositoryId: true,
  status: true,
  stage: true,
  currentStageName: true,
  stageLogs: true,
  error: true,
  triggeredBy: true,
  summary: true,
  startedAt: true,
  completedAt: true,
  repository: {
    select: { name: true, fullName: true, defaultBranch: true, language: true },
  },
} as const;

async function loadUserJobsSnapshot(userId: string) {
  const now = Date.now();

  // Each tick loads only the active runs; finished runs are loaded once, when none remain.
  const candidates = await prisma.scanJob.findMany({
    where: { userId, status: { in: ["RUNNING", "QUEUED"] } },
    orderBy: { startedAt: "desc" },
    take: 10,
    select: CAROUSEL_JOB_SELECT,
  });

  // Recover active runs that have made no stage progress for 10 minutes
  const staleIds: string[] = [];
  for (const job of candidates) {
    if (isStaleRun(job, now)) {
      staleIds.push(job.id);
      job.status = "FAILED";
      job.error = STALE_RUN_ERROR;
    }
  }

  if (staleIds.length > 0) {
    await prisma.scanJob
      .updateMany({
        where: { id: { in: staleIds }, userId },
        data: { status: "FAILED", error: STALE_RUN_ERROR, completedAt: new Date(now) },
      })
      .catch(() => {});
  }

  const activeJobs = candidates.filter((j) => j.status === "RUNNING" || j.status === "QUEUED");
  const displayJobs =
    activeJobs.length > 0
      ? activeJobs
      : await prisma.scanJob.findMany({
          where: { userId },
          orderBy: { startedAt: "desc" },
          take: 5,
          select: CAROUSEL_JOB_SELECT,
        });

  const formatted = displayJobs.map((j) => ({
    id: j.id,
    repositoryId: j.repositoryId,
    repoName: j.repository?.name || "Unknown",
    repoFullName: j.repository?.fullName || "Unknown",
    defaultBranch: j.repository?.defaultBranch || "main",
    language: j.repository?.language || "TypeScript",
    status: j.status,
    stage: j.stage,
    currentStageName: j.currentStageName,
    stageLogs:
      j.stageLogs && typeof j.stageLogs === "object"
        ? (j.stageLogs as Record<string, unknown>)
        : null,
    error: j.error,
    triggeredBy: j.triggeredBy,
    summary: j.summary,
    startedAt: j.startedAt.toISOString(),
    completedAt: j.completedAt ? j.completedAt.toISOString() : null,
  }));

  return {
    activeCount: activeJobs.length,
    jobs: formatted,
    serverNow: Date.now(),
  };
}

/**
 * On-demand SSE stream for Dashboard Live Pipeline Carousel.
 * Closes cleanly with `event: idle` whenever zero active jobs exist (eliminating idle DB polling).
 */
export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const userId = session.user.id;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let isClosed = false;
      let lastHash = "";
      let interval: ReturnType<typeof setInterval> | null = null;

      const closeStream = () => {
        if (isClosed) return;
        isClosed = true;
        if (interval) {
          clearInterval(interval);
          interval = null;
        }
        try {
          controller.close();
        } catch {
          // ignore already closed
        }
      };

      const sendEvent = (event: string, data: unknown) => {
        if (isClosed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          closeStream();
        }
      };

      const pushSnapshot = async (): Promise<number> => {
        try {
          const snapshot = await loadUserJobsSnapshot(userId);
          const hash = JSON.stringify(
            snapshot.jobs.map((j) => [j.id, j.status, j.stage, j.stageLogs, j.completedAt])
          );
          if (hash !== lastHash) {
            lastHash = hash;
            sendEvent("snapshot", snapshot);
          }
          if (snapshot.activeCount === 0) {
            sendEvent("idle", { activeCount: 0 });
            closeStream();
          }
          return snapshot.activeCount;
        } catch (err) {
          logSafeError("[Active Modernization Stream] Snapshot error", err, "warn");
          return 0;
        }
      };

      // Listen for a disconnect before the first query, so leaving during it is not missed.
      req.signal.addEventListener("abort", closeStream);

      const initialActive = await pushSnapshot();
      if (initialActive === 0 || isClosed || req.signal.aborted) {
        closeStream();
        return;
      }

      // Only check DB while >= 1 job is actively executing
      interval = setInterval(() => {
        if (isClosed) {
          closeStream();
          return;
        }
        void pushSnapshot();
      }, 1500);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
