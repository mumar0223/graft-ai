import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getVerifiedSession, invalidateCachedSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { removeAllUserWebhooks } from "@/lib/github/webhook-registrar";
import { cookies } from "next/headers";
import { logSafeError } from "@/lib/http/safe-error";

export async function POST(req: Request) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { deleteRepositories, purgeHistory, clearConversations } = body;

    // 1. Fetch user's active token to remove webhooks from GitHub
    const userRecord = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { githubAccessToken: true },
    });

    if (userRecord?.githubAccessToken) {
      await removeAllUserWebhooks(session.user.id, userRecord.githubAccessToken).catch((e) =>
        logSafeError("[Disconnect] Failed to remove some webhooks from GitHub", e, "warn")
      );
    }

    // 2. Perform user-selected cleanups
    if (deleteRepositories) {
      // Deleting repositories automatically cascades to ScanJobs, DeprecationFindings, and VulnerabilityReports
      await prisma.repository.deleteMany({
        where: { userId: session.user.id },
      });
    } else if (purgeHistory) {
      // If user chose to keep repositories but purge scan history & findings:
      await prisma.scanJob.deleteMany({
        where: { userId: session.user.id },
      });
      await prisma.deprecationFinding.deleteMany({
        where: { userId: session.user.id },
      });
      await prisma.vulnerabilityReport.deleteMany({
        where: { userId: session.user.id },
      });
    }

    if (clearConversations) {
      await prisma.conversation.deleteMany({
        where: { userId: session.user.id },
      });
      await prisma.agentStudioConversation.deleteMany({
        where: { userId: session.user.id },
      });
    }

    // 3. Unlink GitHub identity from the current authenticated user
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        githubId: null,
        githubUsername: null,
        githubAccessToken: null,
      },
    });

    // 4. Invalidate in-memory session cache so subsequent queries reflect unlinked state
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      invalidateCachedSession(token);
    }

    return NextResponse.json({
      success: true,
      message: "GitHub account disconnected and selected resources cleaned successfully.",
    });
  } catch (err: unknown) {
    logSafeError("Failed to disconnect GitHub", err);
    return NextResponse.json(
      { error: "Failed to disconnect GitHub." },
      { status: 500 }
    );
  }
}
