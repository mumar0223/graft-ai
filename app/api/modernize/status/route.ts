import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { isStaleRun, STALE_RUN_ERROR } from "@/lib/automation/pipeline-stages";

export async function GET(req: Request) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const repositoryId = searchParams.get("repositoryId");
  const jobId = searchParams.get("jobId");

  try {
    let scanJob = null;

    if (jobId) {
      scanJob = await prisma.scanJob.findFirst({
        where: { id: jobId, userId: session.user.id },
      });
    } else if (repositoryId) {
      scanJob = await prisma.scanJob.findFirst({
        where: { repositoryId, userId: session.user.id },
        orderBy: { startedAt: "desc" },
      });
    }

    if (!scanJob) {
      return NextResponse.json({ scanJob: null });
    }

    // A run with no stage progress for 10 minutes is lost: mark it FAILED, never COMPLETED
    if (isStaleRun(scanJob, Date.now())) {
      scanJob = await prisma.scanJob.update({
        where: { id: scanJob.id },
        data: { status: "FAILED", error: STALE_RUN_ERROR, completedAt: new Date() },
      });
    }

    return NextResponse.json({
      scanJob: {
        id: scanJob.id,
        status: scanJob.status,
        stage: scanJob.stage,
        currentStageName: scanJob.currentStageName,
        stageLogs: scanJob.stageLogs,
        toolCalls: scanJob.toolCalls,
        error: scanJob.error,
        summary: scanJob.summary,
        startedAt: scanJob.startedAt.toISOString(),
        completedAt: scanJob.completedAt ? scanJob.completedAt.toISOString() : null,
      },
    });
  } catch {
    console.error("Status fetch error.");
    return NextResponse.json(
      { error: "Failed to fetch scan job status" },
      { status: 500 }
    );
  }
}
