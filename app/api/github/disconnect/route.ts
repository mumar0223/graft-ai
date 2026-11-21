import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getVerifiedSession, invalidateCachedSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { removeAllUserWebhooks } from "@/lib/github/webhook-registrar";
import { cookies } from "next/headers";

export async function POST() {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    // 1. Fetch user's active token to remove webhooks from GitHub
    const userRecord = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { githubAccessToken: true },
    });

    if (userRecord?.githubAccessToken) {
      await removeAllUserWebhooks(session.user.id, userRecord.githubAccessToken).catch((e) =>
        console.warn("[Disconnect] Failed to remove some webhooks from GitHub:", e)
      );
    }

    // 2. Unlink GitHub identity from the current authenticated user
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        githubId: null,
        githubUsername: null,
        githubAccessToken: null,
      },
    });

    // 3. Invalidate in-memory session cache so subsequent queries reflect unlinked state
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (token) {
      invalidateCachedSession(token);
    }

    return NextResponse.json({
      success: true,
      message: "GitHub account disconnected and webhooks removed successfully.",
    });
  } catch (err: any) {
    console.error("Failed to disconnect GitHub:", err);
    return NextResponse.json(
      { error: err.message || "Failed to disconnect GitHub." },
      { status: 500 }
    );
  }
}
