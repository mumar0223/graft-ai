import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { searchWorkspaceEntities } from "@/lib/search/workspace-search";
import { logSafeError } from "@/lib/http/safe-error";

export async function GET(req: Request) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();

  try {
    const result = await searchWorkspaceEntities({
      userId: session.user.id,
      query: q,
      includeScanJobs: false,
      limit: 6,
    });

    return NextResponse.json({
      repositories: q ? result.repositories : [],
      findings: result.findings,
      navigation: result.navigation,
    });
  } catch (err) {
    logSafeError("Search API error", err);
    return NextResponse.json(
      { error: "Failed to perform database search" },
      { status: 500 }
    );
  }
}
