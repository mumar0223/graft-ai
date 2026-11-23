import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { MigrationMainView, type RepositoryMigrationSummary } from "@/components/dashboard/migration-main-view";

export default async function MigrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ repo?: string }>;
}) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const { repo } = await searchParams;
  const userId = session.user.id;

  // Only what the overview shows: repository basics, finding counts (counted in the
  // database), and the latest run's summary. Finding rows and stage logs load only
  // on the review page.
  const [repos, findingCounts] = await Promise.all([
    prisma.repository.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        language: true,
        healthScore: true,
        lastScanAt: true,
        scanJobs: {
          select: { id: true, summary: true },
          orderBy: { startedAt: "desc" },
          take: 1,
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.deprecationFinding.groupBy({
      by: ["repositoryId", "status"],
      where: { userId },
      _count: { _all: true },
    }),
  ]);

  const countsByRepo = new Map<string, { total: number; patched: number; pending: number; prOpened: number }>();
  for (const row of findingCounts) {
    const entry = countsByRepo.get(row.repositoryId) ?? { total: 0, patched: 0, pending: 0, prOpened: 0 };
    const n = row._count._all;
    entry.total += n;
    if (row.status === "PATCHED") entry.patched += n;
    if (row.status === "PENDING") entry.pending += n;
    if (row.status === "PR_OPENED") entry.prOpened += n;
    countsByRepo.set(row.repositoryId, entry);
  }

  const formatted: RepositoryMigrationSummary[] = repos.map((r) => {
    const counts = countsByRepo.get(r.id) ?? { total: 0, patched: 0, pending: 0, prOpened: 0 };
    const latest = r.scanJobs[0];
    return {
      id: r.id,
      name: r.name,
      fullName: r.fullName,
      defaultBranch: r.defaultBranch || "main",
      language: r.language,
      healthScore: r.lastScanAt ? r.healthScore : null,
      totalFindings: counts.total,
      patchedCount: counts.patched,
      pendingCount: counts.pending,
      prOpenedCount: counts.prOpened,
      latestScanJob: latest ? { id: latest.id, summary: latest.summary } : null,
    };
  });

  return (
    <MigrationMainView
      repositories={formatted}
      initialRepoId={repo || undefined}
    />
  );
}
