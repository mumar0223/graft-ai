import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const repos = await prisma.repository.findMany({
      where: { userId: session.user.id },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        language: true,
        healthScore: true,
        deprecatedApisCount: true,
        outdatedDepsCount: true,
        scanFrequency: true,
        scanEnabled: true,
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ repositories: repos });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to fetch repositories" },
      { status: 500 }
    );
  }
}

