import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { logSafeError } from "@/lib/http/safe-error";
import { listGitHubReposForUser } from "@/lib/github/app-install";

export async function GET(): Promise<NextResponse> {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Fetch user's stored GitHub Access Token
  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { githubAccessToken: true, githubUsername: true },
  });

  if (!dbUser?.githubAccessToken) {
    return NextResponse.json(
      { error: "GitHub account not connected", connected: false },
      { status: 400 }
    );
  }

  // Same list as the Import page: repositories inside the user's GitHub App
  // installations, so every one returned can also be pushed to.
  const result = await listGitHubReposForUser(dbUser.githubAccessToken);
  if (!result.ok) {
    if (result.status === 401) {
      // Token was revoked on GitHub.
      await prisma.user.update({
        where: { id: session.user.id },
        data: { githubAccessToken: null },
        select: { id: true },
      });
      return NextResponse.json(
        { error: "GitHub token expired or revoked. Please reconnect.", connected: false },
        { status: 401 }
      );
    }
    logSafeError("Error fetching GitHub repos", { name: "GitHubError", code: String(result.status) });
    return NextResponse.json(
      { error: "Failed to fetch repositories from GitHub" },
      { status: 502 }
    );
  }

  return NextResponse.json({
    connected: true,
    username: dbUser.githubUsername,
    appInstalled: result.installed,
    repositories: result.repositories,
  });
}

