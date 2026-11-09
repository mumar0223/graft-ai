import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { inngest } from "@/lib/inngest/client";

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

    // Auto-capture current time if first scan
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentSecond = now.getSeconds();
    const currentAmPm = currentHour >= 12 ? "PM" : "AM";
    const hour12 = currentHour % 12 || 12;

    // Update repository lastScanAt & save first-run timing if not already custom set
    await prisma.repository.update({
      where: { id: repo.id },
      data: {
        lastScanAt: now,
        // If repo has default hour and no previous scan, capture this exact execution time
        ...(repo.lastScanAt === null
          ? {
              scanHour: hour12,
              scanMinute: currentMinute,
              scanSecond: currentSecond,
              scanAmPm: currentAmPm,
            }
          : {}),
      },
    });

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
            logs: [`[DependencySentinel] Pipeline triggered. Connecting Inngest event loop...`],
            toolCalls: ["read_package_json"],
            status: "running",
          },
        },
        toolCalls: ["read_package_json"],
      },
    });

    // Send real durable Inngest event
    try {
      await inngest.send({
        name: "repo/modernize.requested",
        data: {
          repositoryId: repo.id,
          scanJobId: scanJob.id,
        },
      });
    } catch (inngestErr) {
      console.warn("Inngest send event warning (local dev fallback):", inngestErr);
    }

    return NextResponse.json({
      success: true,
      scanJobId: scanJob.id,
      repositoryId: repo.id,
      repoName: repo.name,
      fullName: repo.fullName,
      status: "RUNNING",
      stage: 1,
    });
  } catch (err: any) {
    console.error("Modernize trigger error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to trigger modernization sweep." },
      { status: 500 }
    );
  }
}
