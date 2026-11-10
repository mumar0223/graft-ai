import { NextRequest } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events (SSE) Stream for Real-Time Pipeline Stage Updates
 * Completely eliminates client-side setInterval polling.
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

  if (!repositoryId && !scanJobId) {
    return new Response(JSON.stringify({ error: "repositoryId or scanJobId required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let isClosed = false;

      const sendEvent = (event: string, data: any) => {
        if (isClosed) return;
        try {
          const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
          controller.enqueue(encoder.encode(payload));
        } catch {
          isClosed = true;
        }
      };

      // 1. Send initial state immediately
      let lastUpdatedStr = "";
      try {
        let initialJob = scanJobId
          ? await prisma.scanJob.findUnique({ where: { id: scanJobId } })
          : await prisma.scanJob.findFirst({
              where: { repositoryId: repositoryId!, userId: session.user.id },
              orderBy: { startedAt: "desc" },
            });

        // Auto-recover stale jobs stuck in RUNNING for > 3 minutes
        if (initialJob && initialJob.status === "RUNNING") {
          const ageMs = Date.now() - new Date(initialJob.startedAt).getTime();
          if (ageMs > 3 * 60 * 1000) {
            initialJob = await prisma.scanJob.update({
              where: { id: initialJob.id },
              data: {
                status: "FAILED",
                error: "Execution timeout exceeded. Sweep can be re-run.",
              },
            });
          }
        }

        if (initialJob) {
          lastUpdatedStr = `${initialJob.id}-${initialJob.stage}-${initialJob.status}-${JSON.stringify(initialJob.stageLogs)}`;
          sendEvent("message", { scanJob: initialJob });

          // If already completed or failed, close right away
          if (initialJob.status !== "RUNNING") {
            sendEvent("done", { scanJob: initialJob });
            isClosed = true;
            controller.close();
            return;
          }
        } else {
          sendEvent("message", { scanJob: null });
          sendEvent("done", { scanJob: null });
          isClosed = true;
          controller.close();
          return;
        }
      } catch (err) {
        console.warn("[SSE Stream] Initial fetch error:", err);
      }

      // 2. Poll server-side every 400ms while running and stream updates to client
      const interval = setInterval(async () => {
        if (isClosed) {
          clearInterval(interval);
          return;
        }

        try {
          const job = scanJobId
            ? await prisma.scanJob.findUnique({ where: { id: scanJobId } })
            : await prisma.scanJob.findFirst({
                where: { repositoryId: repositoryId!, userId: session.user.id },
                orderBy: { startedAt: "desc" },
              });

          if (!job) return;

          const currentSnapshot = `${job.id}-${job.stage}-${job.status}-${JSON.stringify(job.stageLogs)}`;
          if (currentSnapshot !== lastUpdatedStr) {
            lastUpdatedStr = currentSnapshot;
            sendEvent("message", { scanJob: job });
          }

          if (job.status === "COMPLETED" || job.status === "FAILED") {
            sendEvent("done", { scanJob: job });
            clearInterval(interval);
            isClosed = true;
            try {
              controller.close();
            } catch {
              // ignore
            }
          }
        } catch (pollErr) {
          console.warn("[SSE Stream] Polling error:", pollErr);
        }
      }, 400);

      // Handle client disconnect
      req.signal.addEventListener("abort", () => {
        isClosed = true;
        clearInterval(interval);
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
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

