import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { inngest } from "@/lib/inngest/client";
import { logSafeError } from "@/lib/http/safe-error";

export async function POST(req: Request) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    let { repositoryId } = body;

    // If no repositoryId specified, grab the user's first active repository
    if (!repositoryId) {
      const firstRepo = await prisma.repository.findFirst({
        where: { userId: session.user.id },
      });
      if (firstRepo) {
        repositoryId = firstRepo.id;
      }
    }

    if (!repositoryId) {
      return NextResponse.json(
        { error: "No connected repository found to modernize." },
        { status: 400 }
      );
    }

    const repo = await prisma.repository.findFirst({
      where: { id: repositoryId, userId: session.user.id },
    });

    if (!repo) {
      return NextResponse.json(
        { error: "Repository not found or access denied." },
        { status: 404 }
      );
    }

    // A manual sweep never changes the repository's saved schedule.

    // Create new active ScanJob in PostgreSQL with stage 1 initialized
    const scanJob = await prisma.scanJob.create({
      data: {
        userId: session.user.id,
        repositoryId: repo.id,
        status: "RUNNING",
        stage: 1,
        currentStageName: "Dependency Sentinel",
        triggeredBy: "MANUAL",
        summary: `Live 5-Stage Modernization Sweep for ${repo.name}`,
        stageLogs: {
          step1: {
            logs: [`[DependencySentinel] Pipeline triggered. Connecting background worker...`],
            toolCalls: ["read_package_json"],
            status: "running",
          },
        },
        toolCalls: ["read_package_json"],
      },
    });

    // Send real durable Inngest event; roll back orphaned ScanJob if worker is offline
    try {
      await inngest.send({
        // Idempotency key: a retried request never dispatches this run twice.
        id: `run-${scanJob.id}`,
        name: "repo/modernize.requested",
        data: {
          repositoryId: repo.id,
          scanJobId: scanJob.id,
        },
      });
    } catch (inngestErr) {
      logSafeError("[Modernize Trigger] Worker dispatch failed", inngestErr, "warn");
      await prisma.scanJob.delete({ where: { id: scanJob.id } }).catch(() => {});
      return NextResponse.json(
        {
          error:
            "Background pipeline worker is offline. Start Inngest dev server or try again later.",
        },
        { status: 503 }
      );
    }

    // lastScanAt is written by Stage 2 once the source tree is actually scanned.

    return NextResponse.json({
      success: true,
      scanJobId: scanJob.id,
      repositoryId: repo.id,
      repoName: repo.name,
      fullName: repo.fullName,
      status: "RUNNING",
      stage: 1,
    });
  } catch {
    return NextResponse.json(
      { error: "The sweep couldn't start. Nothing ran; try again in a moment." },
      { status: 500 }
    );
  }
}
