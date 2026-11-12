import { NextRequest } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const STALE_JOB_MS = 3 * 60 * 1000;

async function loadUserJobsSnapshot(userId: string) {
  const now = Date.now();

  const jobs = await prisma.scanJob.findMany({
    where: { userId },
    orderBy: { startedAt: "desc" },
    take: 10,
    include: {
      repository: {
        select: { id: true, name: true, fullName: true, defaultBranch: true, language: true },
      },
    },
  });

  // Auto-recover stale RUNNING or QUEUED jobs stuck for > 3 minutes
  const staleIds: string[] = [];
  for (const job of jobs) {
    if (
      (job.status === "RUNNING" || job.status === "QUEUED") &&
      now - job.startedAt.getTime() > STALE_JOB_MS
    ) {
      staleIds.push(job.id);
      job.status = "FAILED";
      job.error = "Execution timeout exceeded. Sweep can be re-run.";
    }
  }

  if (staleIds.length > 0) {
    await prisma.scanJob
      .updateMany({
        where: { id: { in: staleIds } },
        data: {
          status: "FAILED",
          error: "Execution timeout exceeded. Sweep can be re-run.",
        },
      })
      .catch(() => {});
  }

  const activeJobs = jobs.filter((j) => j.status === "RUNNING" || j.status === "QUEUED");
  const displayJobs = activeJobs.length > 0 ? activeJobs : jobs.slice(0, 5);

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
    toolCalls: Array.isArray(j.toolCalls) ? (j.toolCalls as string[]) : [],
    error: j.error,
    triggeredBy: j.triggeredBy,
    summary: j.summary,
    startedAt: j.startedAt.toISOString(),
    completedAt: j.completedAt ? j.completedAt.toISOString() : null,
  }));

  return {
    activeCount: activeJobs.length,
    jobs: formatted,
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
          console.warn("[Active Modernization Stream] Snapshot error:", err);
          return 0;
        }
      };

      const initialActive = await pushSnapshot();
      if (initialActive === 0 || isClosed) {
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

      req.signal.addEventListener("abort", closeStream);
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
