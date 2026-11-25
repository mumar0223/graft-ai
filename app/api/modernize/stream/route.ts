import { NextRequest } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  isTerminalRunStatus,
  isStaleRun,
  STALE_RUN_ERROR,
} from "@/lib/automation/pipeline-stages";

export const dynamic = "force-dynamic";

/** The run fields the pipeline card and full pipeline page read. */
const RUN_SNAPSHOT_SELECT = {
  id: true,
  repositoryId: true,
  status: true,
  stage: true,
  currentStageName: true,
  stageLogs: true,
  summary: true,
  error: true,
  triggeredBy: true,
  startedAt: true,
  completedAt: true,
} as const;

/**
 * Server-Sent Events (SSE) Stream for Real-Time Pipeline Stage Updates
 * Completely eliminates client-side setInterval polling.
 * Every event carries `serverNow` so clients count stage timers on the server's clock.
 */
export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { searchParams } = new URL(req.url);
  const repositoryId = searchParams.get("repositoryId");
  const scanJobId = searchParams.get("scanJobId");
  const userId = session.user.id;

  if (!repositoryId && !scanJobId) {
    return new Response(JSON.stringify({ error: "repositoryId or scanJobId required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // A run is only visible to its owner, whether it is looked up by ID or by repository.
  // Only the fields the pipeline views read; this runs every 400 ms.
  const loadJob = () =>
    scanJobId
      ? prisma.scanJob.findFirst({
          where: { id: scanJobId, userId, ...(repositoryId ? { repositoryId } : {}) },
          select: RUN_SNAPSHOT_SELECT,
        })
      : prisma.scanJob.findFirst({
          where: { repositoryId: repositoryId!, userId },
          orderBy: { startedAt: "desc" },
          select: RUN_SNAPSHOT_SELECT,
        });

  const markStale = (id: string) =>
    prisma.scanJob.update({
      where: { id },
      data: { status: "FAILED", error: STALE_RUN_ERROR, completedAt: new Date() },
      select: RUN_SNAPSHOT_SELECT,
    });

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let isClosed = false;
      let interval: ReturnType<typeof setInterval> | null = null;

      const safeClose = () => {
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

      const sendEvent = (event: string, data: Record<string, unknown>) => {
        if (isClosed) return;
        try {
          const payload = `event: ${event}\ndata: ${JSON.stringify({ ...data, serverNow: Date.now() })}\n\n`;
          controller.enqueue(encoder.encode(payload));
        } catch {
          safeClose();
        }
      };

      req.signal.addEventListener("abort", safeClose);

      // 1. Send initial state immediately
      let lastUpdatedStr = "";
      try {
        let initialJob = await loadJob();

        // Recover runs that have made no stage progress for 10 minutes
        if (initialJob && isStaleRun(initialJob, Date.now())) {
          initialJob = await markStale(initialJob.id);
        }

        if (!initialJob) {
          sendEvent("message", { scanJob: null });
          sendEvent("done", { scanJob: null });
          safeClose();
          return;
        }

        lastUpdatedStr = `${initialJob.id}-${initialJob.stage}-${initialJob.status}-${JSON.stringify(initialJob.stageLogs)}`;
        sendEvent("message", { scanJob: initialJob });

        if (isTerminalRunStatus(initialJob.status)) {
          sendEvent("done", { scanJob: initialJob });
          safeClose();
          return;
        }
      } catch {
        console.warn("[SSE Stream] Initial fetch failed.");
      }

      // 2. Poll server-side every 400ms while running and stream changed snapshots.
      //    A tick is skipped while the previous one is still waiting on the database.
      let tickInFlight = false;
      interval = setInterval(async () => {
        if (isClosed || tickInFlight) return;
        tickInFlight = true;
        try {
          let job = await loadJob();
          if (isClosed) return;

          // The run row is gone (deleted repository or rolled-back run): end the stream
          // with `done` so the browser closes it instead of reconnecting forever.
          if (!job) {
            sendEvent("done", { scanJob: null });
            safeClose();
            return;
          }

          if (isStaleRun(job, Date.now())) {
            job = await markStale(job.id);
          }

          const currentSnapshot = `${job.id}-${job.stage}-${job.status}-${JSON.stringify(job.stageLogs)}`;
          if (currentSnapshot !== lastUpdatedStr) {
            lastUpdatedStr = currentSnapshot;
            sendEvent("message", { scanJob: job });
          }

          if (isTerminalRunStatus(job.status)) {
            sendEvent("done", { scanJob: job });
            safeClose();
          }
        } catch {
          console.warn("[SSE Stream] Polling read failed.");
        } finally {
          tickInFlight = false;
        }
      }, 400);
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
