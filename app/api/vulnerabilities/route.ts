import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { getVulnerabilityHubData } from "@/lib/security/vulnerability-queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await getVulnerabilityHubData(session.user.id);
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Unable to load vulnerability intelligence right now." },
      { status: 500 }
    );
  }
}

