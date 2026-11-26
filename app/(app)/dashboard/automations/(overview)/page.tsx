import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  AutomationsMainView,
  type RepositoryOption,
} from "@/components/dashboard/automations-main-view";
import { loadLatestRunsByRepository, toLastRunSummary } from "@/lib/automation/last-run-queries";

interface AutomationsPageProps {
  searchParams: Promise<{ repo?: string }>;
}

/**
 * Only the fields the repository cards and pipeline card render, plus one small
 * latest-run row per repository for the "Last run" line.
 */
async function loadAutomationsOverview(
  userId: string
): Promise<{ repositories: RepositoryOption[]; serverNowMs: number }> {
  const [repositories, latestRuns] = await Promise.all([
    prisma.repository.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        language: true,
        scanEnabled: true,
        healthScore: true,
        lastScanAt: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    loadLatestRunsByRepository(userId),
  ]);

  return {
    serverNowMs: Date.now(),
    repositories: repositories.map((r) => {
      const latest = latestRuns.get(r.id);
      return {
        id: r.id,
        name: r.name,
        fullName: r.fullName,
        defaultBranch: r.defaultBranch || "main",
        language: r.language || "TypeScript",
        scanEnabled: r.scanEnabled,
        // Unscanned repositories show "Unscanned", never the schema default score.
        healthScore: r.lastScanAt ? r.healthScore : null,
        lastRun: latest ? toLastRunSummary(latest) : null,
      };
    }),
  };
}

export default async function AutomationsPage({ searchParams }: AutomationsPageProps) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const { repo: initialRepoId } = await searchParams;
  const { repositories, serverNowMs } = await loadAutomationsOverview(session.user.id);

  return (
    <AutomationsMainView
      repositories={repositories}
      initialRepoId={initialRepoId}
      serverNowMs={serverNowMs}
    />
  );
}
