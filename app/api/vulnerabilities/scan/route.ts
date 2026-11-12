import { after, NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { executeAndPersistSecurityAudit } from "@/lib/security/vulnerability-advisor";

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const body = (await req.json().catch(() => ({}))) as {
    repositoryId?: string;
    scanAll?: boolean;
  };

  let targetRepos: Array<{ id: string; name: string }> = [];

  if (body.repositoryId) {
    const repo = await prisma.repository.findFirst({
      where: { id: body.repositoryId, userId },
      select: { id: true, name: true },
    });
    if (!repo) {
      return NextResponse.json({ error: "Repository not found." }, { status: 404 });
    }
    targetRepos = [repo];
  } else {
    targetRepos = await prisma.repository.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      take: 15,
      select: { id: true, name: true },
    });
  }

  if (targetRepos.length === 0) {
    return NextResponse.json(
      { error: "No connected repositories available to audit." },
      { status: 400 }
    );
  }

  // Mark target reports as RUNNING immediately so the UI shows live progress right away
  await Promise.all(
    targetRepos.map((repo) =>
      prisma.vulnerabilityReport.upsert({
        where: { repositoryId: repo.id },
        create: {
          userId,
          repositoryId: repo.id,
          status: "RUNNING",
        },
        update: {
          status: "RUNNING",
          error: null,
        },
      })
    )
  );

  // Execute security audits asynchronously via Next.js `after()` (zero Inngest required)
  const targetIds = targetRepos.map((r) => r.id);
  after(async () => {
    for (const repositoryId of targetIds) {
      await executeAndPersistSecurityAudit({ userId, repositoryId });
    }
  });

  return NextResponse.json(
    {
      queued: true,
      count: targetIds.length,
      repositoryIds: targetIds,
      message:
        targetIds.length === 1
          ? `Security audit started in background for ${targetRepos[0].name}.`
          : `Background security audits started across ${targetIds.length} repositories.`,
    },
    { status: 202 }
  );
}

