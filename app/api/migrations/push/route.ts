import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { pushGitHubMigrationPr } from "@/lib/github/push-pr";

export async function POST(req: Request) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { repositoryId, scanJobId, branchName, prTitle, prBody, commitMessage, files } = body;

    if (!repositoryId) {
      return NextResponse.json({ error: "repositoryId required" }, { status: 400 });
    }

    const result = await pushGitHubMigrationPr({
      userId: session.user.id,
      repositoryId,
      scanJobId,
      branchName,
      prTitle,
      prBody,
      commitMessage,
      files,
      source: "REVIEW",
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, reconnectRequired: result.reconnectRequired === true },
        { status: result.status }
      );
    }

    return NextResponse.json({
      success: true,
      branchName: result.branchName,
      prUrl: result.prUrl,
      prNumber: result.prNumber,
      prTitle: result.prTitle,
      commitSha: result.commitSha,
      committedFiles: result.committedFiles,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to push approved migration to GitHub." },
      { status: 500 }
    );
  }
}
