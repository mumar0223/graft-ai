import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { logSafeError } from "@/lib/http/safe-error";

export async function GET() {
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

  try {
    const res = await fetch("https://api.github.com/user/repos?sort=updated&per_page=100&type=all", {
      headers: {
        Authorization: `Bearer ${dbUser.githubAccessToken}`,
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "GRAFT-Modernization-Engine",
      },
    });

    if (!res.ok) {
      if (res.status === 401) {
        // Token was revoked on GitHub
        await prisma.user.update({
          where: { id: session.user.id },
          data: { githubAccessToken: null },
        });
        return NextResponse.json(
          { error: "GitHub token expired or revoked. Please reconnect.", connected: false },
          { status: 401 }
        );
      }
      throw new Error(`GitHub API error: ${res.status}`);
    }

    const repos = await res.json();

    // Map to clean format
    const formatted = repos.map((r: any) => ({
      id: String(r.id),
      name: r.name,
      fullName: r.full_name,
      private: r.private,
      htmlUrl: r.html_url,
      description: r.description,
      language: r.language || "TypeScript",
      defaultBranch: r.default_branch || "main",
      updatedAt: r.updated_at,
      pushedAt: r.pushed_at,
    }));

    return NextResponse.json({
      connected: true,
      username: dbUser.githubUsername,
      repositories: formatted,
    });
  } catch (err: unknown) {
    logSafeError("Error fetching GitHub repos", err);
    return NextResponse.json(
      { error: "Failed to fetch repositories from GitHub" },
      { status: 500 }
    );
  }
}

