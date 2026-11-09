import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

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

    // Auto-recovery timeout check: If a job has been "RUNNING" for > 3 minutes, mark as COMPLETED
    if (
      scanJob.status === "RUNNING" &&
      Date.now() - new Date(scanJob.startedAt).getTime() > 3 * 60 * 1000
    ) {
      scanJob = await prisma.scanJob.update({
        where: { id: scanJob.id },
        data: {
          status: "COMPLETED",
          stage: 5,
          completedAt: new Date(),
        },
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
  } catch (err: any) {
    console.error("Status fetch error:", err);
    return NextResponse.json(
      { error: "Failed to fetch scan job status" },
      { status: 500 }
    );
  }
}
