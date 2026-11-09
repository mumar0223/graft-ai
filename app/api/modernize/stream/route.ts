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

  if (!repositoryId) {
    return new Response(JSON.stringify({ error: "repositoryId required" }), {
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
        const initialJob = await prisma.scanJob.findFirst({
          where: { repositoryId, userId: session.user.id },
          orderBy: { startedAt: "desc" },
        });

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
          const job = await prisma.scanJob.findFirst({
            where: { repositoryId, userId: session.user.id },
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

