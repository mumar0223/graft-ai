import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import {
  MigrationReviewView,
  type DeprecationFindingItem,
  type ReviewScanJob,
} from "@/components/dashboard/migration-review-view";

export default async function MigrationReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ repo?: string; file?: string; job?: string }>;
}) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const { repo: repoId, file: initialFile, job: jobId } = await searchParams;

  const userId = session.user.id;

  // If no repository specified, pick the user's first repository
  let targetRepoId = repoId;
  if (!targetRepoId) {
    const first = await prisma.repository.findFirst({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });
    if (!first) {
      redirect("/dashboard/connect");
    }
    targetRepoId = first.id;
  }

  // Every query is scoped by the verified user, so all three run in parallel.
  // Findings and runs of a repository the user doesn't own come back empty, and
  // the missing repository redirects below.
  const [repo, findingsRaw, jobsRaw] = await Promise.all([
    prisma.repository.findFirst({
      where: { id: targetRepoId, userId },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        language: true,
        healthScore: true,
      },
    }),
    // Staged deprecation findings with the code needed for the diff
    prisma.deprecationFinding.findMany({
      where: { repositoryId: targetRepoId, userId },
      orderBy: { lineNumber: "asc" },
      select: {
        id: true,
        filePath: true,
        lineNumber: true,
        symbolName: true,
        deprecatedInVersion: true,
        replacementSymbol: true,
        originalCode: true,
        proposedCode: true,
        status: true,
        createdAt: true,
      },
    }),
    // Recent runs for this repository (no stage logs)
    prisma.scanJob.findMany({
      where: { repositoryId: targetRepoId, userId },
      orderBy: { startedAt: "desc" },
      take: 10,
      select: {
        id: true,
        status: true,
        stage: true,
        startedAt: true,
        summary: true,
      },
    }),
  ]);

  if (!repo) {
    redirect("/dashboard/migration-studio");
  }

  const findings: DeprecationFindingItem[] = findingsRaw.map((f) => ({
    id: f.id,
    filePath: f.filePath,
    lineNumber: f.lineNumber,
    symbolName: f.symbolName,
    deprecatedInVersion: f.deprecatedInVersion,
    replacementSymbol: f.replacementSymbol,
    originalCode: f.originalCode,
    proposedCode: f.proposedCode,
    status: f.status,
    createdAt: f.createdAt.toISOString(),
  }));

  const historicalJobs: ReviewScanJob[] = jobsRaw.map((j) => ({
    id: j.id,
    status: j.status,
    stage: j.stage,
    startedAt: j.startedAt.toISOString(),
    summary: j.summary,
  }));

  return (
    <MigrationReviewView
      repository={{
        id: repo.id,
        name: repo.name,
        fullName: repo.fullName,
        defaultBranch: repo.defaultBranch || "main",
        language: repo.language,
        healthScore: repo.healthScore,
      }}
      findings={findings}
      historicalJobs={historicalJobs}
      initialJobId={jobId || historicalJobs[0]?.id}
      initialFile={initialFile}
    />
  );
}

