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

  // If no repository specified, pick the user's first repository
  let targetRepoId = repoId;
  if (!targetRepoId) {
    const first = await prisma.repository.findFirst({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });
    if (!first) {
      redirect("/dashboard/connect");
    }
    targetRepoId = first.id;
  }

  const repo = await prisma.repository.findFirst({
    where: { id: targetRepoId, userId: session.user.id },
    select: {
      id: true,
      name: true,
      fullName: true,
      defaultBranch: true,
      language: true,
      healthScore: true,
    },
  });

  if (!repo) {
    redirect("/dashboard/migration-studio");
  }

  // Fetch real staged deprecation findings from Neon PostgreSQL
  const findingsRaw = await prisma.deprecationFinding.findMany({
    where: { repositoryId: repo.id, userId: session.user.id },
    orderBy: { lineNumber: "asc" },
  });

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

  // Fetch historical scan jobs for this repository
  const jobsRaw = await prisma.scanJob.findMany({
    where: { repositoryId: repo.id, userId: session.user.id },
    orderBy: { startedAt: "desc" },
    take: 10,
    select: {
      id: true,
      status: true,
      stage: true,
      startedAt: true,
      summary: true,
    },
  });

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

