import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { getRepoVulnerabilityDetailData } from "@/lib/security/vulnerability-queries";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ repoId: string }> }
) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { repoId } = await context.params;
  if (!repoId) {
    return NextResponse.json({ error: "Repository ID required." }, { status: 400 });
  }

  try {
    const data = await getRepoVulnerabilityDetailData(session.user.id, repoId);
    if (!data) {
      return NextResponse.json({ error: "Repository not found." }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Unable to load repository security report right now." },
      { status: 500 }
    );
  }
}

