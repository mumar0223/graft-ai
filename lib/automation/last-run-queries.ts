import { prisma } from "@/lib/prisma";
import type { LastRunSummary } from "@/lib/automation/last-run";

export interface LatestRunRow {
  id: string;
  repositoryId: string;
  status: string;
  triggeredBy: string;
  startedAt: Date;
  completedAt: Date | null;
}

interface RawLatestRunRow {
  id: string;
  repositoryId: string;
  status: string;
  triggeredBy: string;
  startedAt: Date | string;
  completedAt: Date | string | null;
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/**
 * The newest run of each of the user's repositories, one small row per repository.
 * Postgres picks the row with DISTINCT ON, so no stage logs or older runs are loaded.
 */
export async function loadLatestRunsByRepository(userId: string): Promise<Map<string, LatestRunRow>> {
  const rows = await prisma.$queryRaw<RawLatestRunRow[]>`
    SELECT DISTINCT ON ("repositoryId")
      id, "repositoryId", status, "triggeredBy", "startedAt", "completedAt"
    FROM scan_job
    WHERE "userId" = ${userId}
    ORDER BY "repositoryId", "startedAt" DESC
  `;
  const byRepo = new Map<string, LatestRunRow>();
  for (const row of rows) {
    byRepo.set(row.repositoryId, {
      id: row.id,
      repositoryId: row.repositoryId,
      status: row.status,
      triggeredBy: row.triggeredBy,
      startedAt: toDate(row.startedAt),
      completedAt: row.completedAt ? toDate(row.completedAt) : null,
    });
  }
  return byRepo;
}

/** The newest run of one user-owned repository. */
export async function loadLatestRun(userId: string, repositoryId: string): Promise<LastRunSummary | null> {
  const row = await prisma.scanJob.findFirst({
    where: { repositoryId, userId },
    orderBy: { startedAt: "desc" },
    select: { id: true, status: true, triggeredBy: true, startedAt: true },
  });
  return row ? toLastRunSummary(row) : null;
}

export function toLastRunSummary(row: {
  id: string;
  status: string;
  triggeredBy: string;
  startedAt: Date;
}): LastRunSummary {
  return {
    id: row.id,
    status: row.status,
    triggeredBy: row.triggeredBy,
    startedAt: row.startedAt.toISOString(),
  };
}
