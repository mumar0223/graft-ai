import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { autoRegisterRepositoryWebhook, AutoRegisterWebhookResult } from "@/lib/github/webhook-registrar";
import { normalizeUtcOffsetMinutes } from "@/lib/automation/schedule";
import { syncRepositorySchedule } from "@/lib/automation/schedule-dispatch";
import { logSafeError } from "@/lib/http/safe-error";

export async function GET() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Strictly user-centric query
  const repositories = await prisma.repository.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ repositories });
}

export async function POST(req: Request) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, fullName, githubRepoId, defaultBranch, language } = body;

    if (!name || !fullName) {
      return NextResponse.json(
        { error: "Repository name and fullName are required." },
        { status: 400 }
      );
    }

    // Check if repository already connected by this user
    const existing = await prisma.repository.findFirst({
      where: {
        userId: session.user.id,
        fullName,
      },
      select: { id: true },
    });

    if (existing) {
      // Only the ID: the saved graph and file tree never go back to the browser.
      return NextResponse.json(
        { error: "Repository is already connected to your account.", repository: { id: existing.id } },
        { status: 409 }
      );
    }

    // Connect repository strictly under this user
    const repo = await prisma.repository.create({
      data: {
        userId: session.user.id,
        name,
        fullName,
        githubRepoId: githubRepoId ? String(githubRepoId) : null,
        defaultBranch: defaultBranch || "main",
        language: language || "TypeScript",
        scanEnabled: true,
        // Every connected repo starts with its own schedule: daily at 12:00 AM, user's local time.
        scanFrequency: "nightly",
        scanHour: 12,
        scanMinute: 0,
        scanSecond: 0,
        scanAmPm: "AM",
        healthScore: 95,
      },
    });

    // Convert 12:00 AM local to one UTC instant and queue the repo's first timed run.
    try {
      await syncRepositorySchedule({
        repositoryId: repo.id,
        userId: session.user.id,
        mode: "save",
        utcOffsetMinutes: normalizeUtcOffsetMinutes(body.utcOffsetMinutes),
      });
    } catch {
      console.warn("[Repositories] Default schedule could not be queued; the nightly keeper will re-arm it.");
    }

    // Autonomously register GitHub webhook using the connected user's access token
    let webhookRegistration: AutoRegisterWebhookResult | null = null;
    try {
      const userRecord = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { githubAccessToken: true },
      });

      if (userRecord?.githubAccessToken) {
        webhookRegistration = await autoRegisterRepositoryWebhook({
          repoFullName: repo.fullName,
          githubAccessToken: userRecord.githubAccessToken,
        });
      }
    } catch (whErr) {
      logSafeError("[Repositories] Non-fatal webhook auto-registration notice", whErr, "warn");
    }

    return NextResponse.json({
      repository: repo,
      success: true,
      webhook: webhookRegistration,
    }, { status: 201 });
  } catch (err: unknown) {
    logSafeError("Error creating repository", err);
    const code =
      err && typeof err === "object" && "code" in err ? (err as { code?: unknown }).code : undefined;
    // P2002: unique constraint (Repository.fullName) - the repo is already connected.
    const errorMsg =
      code === "P2002"
        ? "This repository is already connected to a Graft account."
        : "Failed to import repository. Please try again.";
    return NextResponse.json({ error: errorMsg }, { status: code === "P2002" ? 409 : 500 });
  }
}

