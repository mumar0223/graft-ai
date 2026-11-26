import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { applySecurityFixesWithPreCheck } from "@/lib/security/vulnerability-advisor";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ repoId: string }> }
) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { repoId } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { packageName?: string };

  // Same live pre-check as the AI approval card: re-audit the manifest on GitHub and
  // skip already-patched packages or an already-open security PR before any write.
  const result = await applySecurityFixesWithPreCheck({
    userId: session.user.id,
    repositoryId: repoId,
    packageName: body.packageName,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.error,
        reconnectRequired: result.reconnectRequired ?? false,
        alreadyFixed: result.alreadyFixed ?? false,
        existingPrUrl: result.existingPrUrl ?? null,
      },
      { status: result.status }
    );
  }

  return NextResponse.json({
    success: true,
    branchName: result.branchName,
    prUrl: result.prUrl,
    prNumber: result.prNumber,
    prTitle: result.prTitle,
    committedFiles: result.committedFiles,
  });
}
