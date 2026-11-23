import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { logSafeError } from "@/lib/http/safe-error";

export async function GET() {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      githubUsername: true,
      bio: true,
      createdAt: true,
      _count: {
        select: {
          repositories: true,
          findings: true,
          scanJobs: true,
        },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, bio, avatarUrl, syncGithubAvatar } = body;

    const dataToUpdate: Record<string, any> = {};

    if (typeof name === "string") {
      dataToUpdate.name = name.trim();
    }

    if (typeof bio === "string") {
      dataToUpdate.bio = bio.trim();
    }

    if (typeof avatarUrl === "string") {
      dataToUpdate.avatarUrl = avatarUrl.trim();
    }

    // If 1-click sync GitHub avatar requested
    if (syncGithubAvatar) {
      const ghUser = session.user.githubUsername;
      if (ghUser) {
        dataToUpdate.avatarUrl = `https://github.com/${ghUser}.png`;
      }
    }

    // NOTE: email and githubUsername are intentionally omitted to prevent alteration of OAuth identity

    const updatedUser = await prisma.user.update({
      where: { id: session.user.id },
      data: dataToUpdate,
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        githubUsername: true,
        bio: true,
      },
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error: unknown) {
    logSafeError("Profile update error", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}
