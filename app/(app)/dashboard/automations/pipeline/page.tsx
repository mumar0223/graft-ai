import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { AutomationsPipelineView } from "@/components/dashboard/automations-pipeline-view";
import { loadLatestRun } from "@/lib/automation/last-run-queries";
import type { LastRunSummary } from "@/lib/automation/last-run";

interface PipelinePageProps {
  searchParams: Promise<{ repo?: string; job?: string }>;
}

// Only the fields the pipeline header renders; never the saved graph or file tree.
const PIPELINE_REPO_SELECT = {
  id: true,
  name: true,
  fullName: true,
  defaultBranch: true,
  language: true,
} as const;

interface PipelineRepo {
  id: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language: string | null;
}

interface PipelinePageData {
  repo: PipelineRepo | null;
  ownedJobId: string | null;
  lastRun: LastRunSummary | null;
  /** Server clock when the data was read, for hydration-safe relative times. */
  serverNowMs: number;
}

async function loadPipelinePageData(
  userId: string,
  repoId: string | undefined,
  jobId: string | undefined
): Promise<PipelinePageData> {
  // A requested run is passed on only if it belongs to this user and repository.
  const loadOwnedJobId = async (repositoryId: string): Promise<string | null> => {
    if (!jobId) return null;
    const job = await prisma.scanJob.findFirst({
      where: { id: jobId, userId, repositoryId },
      select: { id: true },
    });
    return job?.id ?? null;
  };

  const empty: PipelinePageData = { repo: null, ownedJobId: null, lastRun: null, serverNowMs: Date.now() };

  if (repoId) {
    // Every query is scoped by the same user and repository, so they run in parallel.
    const [repo, ownedJobId, lastRun] = await Promise.all([
      prisma.repository.findFirst({ where: { id: repoId, userId }, select: PIPELINE_REPO_SELECT }),
      loadOwnedJobId(repoId),
      loadLatestRun(userId, repoId),
    ]);
    return repo ? { repo, ownedJobId, lastRun, serverNowMs: Date.now() } : empty;
  }

  const repo = await prisma.repository.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: PIPELINE_REPO_SELECT,
  });
  if (!repo) return empty;
  const [ownedJobId, lastRun] = await Promise.all([loadOwnedJobId(repo.id), loadLatestRun(userId, repo.id)]);
  return { repo, ownedJobId, lastRun, serverNowMs: Date.now() };
}

export default async function AutomationsPipelinePage({ searchParams }: PipelinePageProps) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const { repo: repoId, job: jobId } = await searchParams;
  const { repo, ownedJobId, lastRun, serverNowMs } = await loadPipelinePageData(
    session.user.id,
    repoId,
    jobId
  );

  if (!repo) {
    redirect("/dashboard/automations");
  }

  return (
    <AutomationsPipelineView
      repository={{
        id: repo.id,
        name: repo.name,
        fullName: repo.fullName,
        defaultBranch: repo.defaultBranch || "main",
        language: repo.language || "TypeScript",
      }}
      initialJobId={ownedJobId ?? undefined}
      initialLastRun={lastRun}
      serverNowMs={serverNowMs}
    />
  );
}
