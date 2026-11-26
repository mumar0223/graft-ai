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
        lastScanAt: true,
      },
      orderBy: { updatedAt: "desc" },
    });

    // Unscanned repositories report no health or counters instead of schema defaults.
    return NextResponse.json({
      repositories: repos.map(({ lastScanAt, ...r }) => ({
        ...r,
        healthScore: lastScanAt ? r.healthScore : null,
        deprecatedApisCount: lastScanAt ? r.deprecatedApisCount : 0,
        outdatedDepsCount: lastScanAt ? r.outdatedDepsCount : 0,
        lastScanAt: lastScanAt ? lastScanAt.toISOString() : null,
      })),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: "Failed to fetch repositories" },
      { status: 500 }
    );
  }
}

