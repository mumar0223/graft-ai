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

  // Fetch real repositories with their findings and recent scan jobs
  const repos = await prisma.repository.findMany({
    where: { userId: session.user.id },
    select: {
      id: true,
      name: true,
      fullName: true,
      defaultBranch: true,
      language: true,
      healthScore: true,
      lastScanAt: true,
      findings: {
        select: {
          id: true,
          status: true,
        },
      },
      scanJobs: {
        select: {
          id: true,
          status: true,
          stage: true,
          startedAt: true,
          completedAt: true,
          summary: true,
          stageLogs: true,
        },
        orderBy: { startedAt: "desc" },
        take: 5,
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const formatted: RepositoryMigrationSummary[] = repos.map((r) => {
    const totalFindings = r.findings.length;
    const patchedCount = r.findings.filter((f) => f.status === "PATCHED").length;
    const pendingCount = r.findings.filter((f) => f.status === "PENDING").length;
    const prOpenedCount = r.findings.filter((f) => f.status === "PR_OPENED").length;
    const latestScanJob = r.scanJobs[0]
      ? {
          id: r.scanJobs[0].id,
          status: r.scanJobs[0].status,
          stage: r.scanJobs[0].stage,
          startedAt: r.scanJobs[0].startedAt.toISOString(),
          completedAt: r.scanJobs[0].completedAt?.toISOString() || null,
          summary: r.scanJobs[0].summary,
          stageLogs: r.scanJobs[0].stageLogs,
        }
      : null;

    const historicalScanJobs = r.scanJobs.map((j) => ({
      id: j.id,
      status: j.status,
      stage: j.stage,
      startedAt: j.startedAt.toISOString(),
      summary: j.summary,
    }));

    return {
      id: r.id,
      name: r.name,
      fullName: r.fullName,
      defaultBranch: r.defaultBranch || "main",
      language: r.language,
      healthScore: r.lastScanAt ? r.healthScore : null,
      lastScanAt: r.lastScanAt?.toISOString() || null,
      totalFindings,
      patchedCount,
      pendingCount,
      prOpenedCount,
      latestScanJob,
      historicalScanJobs,
    };
  });

  return (
    <MigrationMainView
      repositories={formatted}
      initialRepoId={repo || undefined}
    />
  );
}

