import { prisma } from "@/lib/prisma";
import {
  getStageDurationMs,
  isStaleRun,
  isSuccessfulRunStatus,
  readStageEntry,
  STALE_RUN_ERROR,
} from "@/lib/automation/pipeline-stages";
import type { DashboardActivityEvents } from "@/lib/dashboard/timeline";
import { loadLatestRunsByRepository } from "@/lib/automation/last-run-queries";

/** Recent runs used for the live carousel (first 12) and the timing/verification panels. */
const RECENT_RUN_LIMIT = 25;

export type { DashboardTimelinePoint } from "@/lib/dashboard/timeline";

export interface DashboardRepoSummary {
  id: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language: string;
  scanEnabled: boolean;
  scanFrequency: string;
  scanHour: number;
  scanMinute: number;
  scanAmPm: string;
  healthScore: number;
  isScanned: boolean;
  outdatedDepsCount: number;
  deprecatedApisCount: number;
  activeFindingCount: number;
  patchedFindingCount: number;
  prOpenedCount: number;
  pullRequestCount: number;
  graphNodeCount: number;
  graphEdgeCount: number;
  lastScanAt: string | null;
  nextScanAt: string | null;
  lastRunId: string | null;
  lastRunStatus: string | null;
  lastRunAt: string | null;
}

export interface DashboardRepoComparisonPoint {
  id: string;
  name: string;
  fullName: string;
  scanned: boolean;
  healthScore: number;
  pending: number;
  patched: number;
  prOpened: number;
  totalFlags: number;
  outdatedDeps: number;
  graphNodes: number;
}

export interface DashboardStackBreakdownItem {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

export interface DashboardFindingItem {
  id: string;
  repositoryId: string;
  repoName: string;
  repoFullName: string;
  filePath: string;
  lineNumber: number;
  symbolName: string;
  deprecatedInVersion: string | null;
  replacementSymbol: string | null;
  status: string;
  createdAt: string;
}

export interface DashboardScanJobItem {
  id: string;
  repositoryId: string;
  repoName: string;
  repoFullName: string;
  defaultBranch: string;
  language: string;
  status: string;
  stage: number;
  currentStageName: string | null;
  stageLogs: Record<string, unknown> | null;
  error: string | null;
  triggeredBy: string;
  summary: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface DashboardNotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  read: boolean;
  actionUrl: string | null;
  actionLabel: string | null;
  createdAt: string;
}

export interface DashboardSecurityAtRiskRepo {
  repositoryId: string;
  name: string;
  fullName: string;
  vulnerableCount: number;
  criticalCount: number;
  highCount: number;
  upgradeCount: number;
  downgradeCount: number;
  codeChangeCount: number;
  leaveAsIsCount: number;
  riskScore: number;
  status: string;
  scannedAt: string | null;
}

export type PullRequestSourceKey = "PIPELINE" | "REVIEW" | "AGENT_STUDIO" | "SECURITY" | "EARLIER";

export interface DashboardPullRequestItem {
  id: string;
  repositoryId: string;
  repoName: string;
  number: number;
  url: string;
  title: string;
  source: string;
  filesChanged: number;
  createdAt: string;
}

export interface DashboardStageTiming {
  stageId: number;
  avgMs: number | null;
  maxMs: number | null;
  samples: number;
}

export interface DashboardAwaitingReviewItem {
  jobId: string;
  repositoryId: string;
  repoName: string;
  repoFullName: string;
  stagedAt: string;
  patchCount: number;
}

export interface DashboardNextRun {
  repositoryId: string;
  repoName: string;
  at: string;
}

export interface DashboardCockpitData {
  serverTimestamp: number;
  metrics: {
    totalRepos: number;
    scannedReposCount: number;
    unscannedReposCount: number;
    cronEnabledCount: number;
    onPushReposCount: number;
    globalHealthScore: number | null;
    totalFindings: number;
    pendingFindings: number;
    patchedFindings: number;
    prOpenedFindings: number;
    totalOutdatedDeps: number;
    totalGraphNodes: number;
    totalGraphEdges: number;
    totalScanJobs: number;
    runningScanJobs: number;
    /** Successful runs: COMPLETED (PR opened) plus STAGED (verified, awaiting review). */
    completedScanJobs: number;
    prOpenedScanJobs: number;
    stagedScanJobs: number;
    failedScanJobs: number;
    sweepSuccessRate: number | null;
    studioConversations: number;
    sidebarConversations: number;
    unreadNotifications: number;
    nextRun: DashboardNextRun | null;
  };
  pullRequests: {
    total: number;
    bySource: Record<PullRequestSourceKey, number>;
    recent: DashboardPullRequestItem[];
  };
  sweepTriggers: Record<string, number>;
  runTiming: {
    avgRunMs: number | null;
    samples: number;
    stages: DashboardStageTiming[];
  };
  verification: {
    e2bRuns: number;
    staticRuns: number;
    selfHealedRuns: number;
    failedRuns: number;
  };
  awaitingReview: DashboardAwaitingReviewItem[];
  securitySummary: {
    auditedRepos: number;
    runningScans: number;
    vulnerablePackages: number;
    criticalCount: number;
    highCount: number;
    upgradeCount: number;
    downgradeCount: number;
    codeChangeCount: number;
    leaveAsIsCount: number;
    lastAuditedAt: string | null;
    atRiskRepos: DashboardSecurityAtRiskRepo[];
  };
  repositories: DashboardRepoSummary[];
  /** Raw 14-day event timestamps. The browser buckets them by its local day. */
  activity: DashboardActivityEvents;
  repoComparisonData: DashboardRepoComparisonPoint[];
  stackBreakdown: DashboardStackBreakdownItem[];
  recentFindings: DashboardFindingItem[];
  recentJobs: DashboardScanJobItem[];
  recentNotifications: DashboardNotificationItem[];
}

const STACK_COLORS = ["#FF2A5F", "#10B981", "#38BDF8", "#F59E0B", "#A855F7", "#F43F5E"];

const PR_URL_PATTERN = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)(?:[/?#].*)?$/;

function classifyFindingEcosystem(filePath: string, repoLang: string): string {
  const lower = (filePath || "").toLowerCase();
  if (lower.endsWith("package.json") || lower.endsWith("package-lock.json")) return "Package Manifests";
  if (lower.endsWith("requirements.txt") || lower.endsWith("pyproject.toml") || lower.endsWith(".py")) {
    return "Python Runtime";
  }
  if (lower.endsWith(".tsx") || lower.endsWith(".jsx")) return "React / JSX Views";
  if (lower.endsWith(".ts") || lower.endsWith(".mts") || lower.endsWith(".cts")) return "TypeScript Modules";
  if (lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith(".cjs")) return "JavaScript Modules";
  if (lower.endsWith("prisma") || lower.endsWith(".sql")) return "Database & Prisma";
  if (lower.endsWith(".go") || lower.endsWith("go.mod")) return "Go Modules";
  if (lower.endsWith("cargo.toml") || lower.endsWith(".rs")) return "Rust Crates";
  return repoLang || "Source Modules";
}

const backfilledUsers = new Set<string>();

/**
 * One-time import of PRs opened before PR records existed. Every PR the shared
 * engine opened left a "Pull Request Created" notification holding its GitHub link,
 * and pipeline PRs left a completion notification. Runs once per user per process;
 * the unique (repositoryId, number) key makes repeats harmless.
 */
async function backfillPullRequestsFromNotifications(
  userId: string,
  repos: Array<{ id: string; fullName: string }>
): Promise<void> {
  if (backfilledUsers.has(userId)) return;
  backfilledUsers.add(userId);
  try {
    const notifications = await prisma.notification.findMany({
      where: {
        userId,
        actionUrl: { startsWith: "https://github.com/" },
        OR: [
          { title: { startsWith: "Pull Request Created" } },
          { title: { startsWith: "Modernization Sweep Completed" } },
        ],
      },
      select: { actionUrl: true, details: true, createdAt: true },
      take: 500,
    });
    const repoByName = new Map(repos.map((r) => [r.fullName.toLowerCase(), r.id]));
    const rows: Array<{
      userId: string;
      repositoryId: string;
      number: number;
      url: string;
      title: string;
      branchName: string;
      source: string;
      createdAt: Date;
    }> = [];
    for (const n of notifications) {
      const match = n.actionUrl ? PR_URL_PATTERN.exec(n.actionUrl) : null;
      if (!match) continue;
      const repositoryId = repoByName.get(match[1].toLowerCase());
      const number = Number(match[2]);
      if (!repositoryId || !Number.isFinite(number) || number <= 0) continue;
      const branch = /Branch:\s*([^\s|.]+)/.exec(n.details || "")?.[1] || "";
      rows.push({
        userId,
        repositoryId,
        number,
        url: n.actionUrl as string,
        title: `Pull request #${number}`,
        branchName: branch.slice(0, 200),
        source: "EARLIER",
        createdAt: n.createdAt,
      });
    }
    if (rows.length > 0) {
      await prisma.pullRequest.createMany({ data: rows, skipDuplicates: true });
    }
  } catch {
    // Retry on the next process start; the dashboard still loads.
    backfilledUsers.delete(userId);
  }
}

/**
 * Loads complete, real, strictly user-scoped telemetry from PostgreSQL for the Dashboard cockpit.
 */
export async function getDashboardCockpitData(userId: string): Promise<DashboardCockpitData> {
  const serverTimestamp = Date.now();
  // 15 days so every browser timezone can fill 14 local days.
  const activitySince = new Date(serverTimestamp - 15 * 24 * 60 * 60 * 1000);

  // One-time PR import per user per process; later loads skip this round trip.
  if (!backfilledUsers.has(userId)) {
    const repoNames = await prisma.repository.findMany({
      where: { userId },
      select: { id: true, fullName: true },
    });
    await backfillPullRequestsFromNotifications(userId, repoNames);
  }

  const [
    rawRepos,
    graphCounts,
    rawFindings,
    rawJobs,
    latestRunByRepo,
    statusCounts,
    triggerCounts,
    activityJobs,
    prSourceCounts,
    prRepoCounts,
    recentPrDates,
    rawRecentPullRequests,
    rawNotifications,
    unreadNotifications,
    studioConversations,
    sidebarConversations,
    rawVulnReports,
  ] = await Promise.all([
    // Scalars only: the saved 3D graph and file tree are never shown here.
    prisma.repository.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        language: true,
        scanEnabled: true,
        scanFrequency: true,
        scanHour: true,
        scanMinute: true,
        scanAmPm: true,
        healthScore: true,
        outdatedDepsCount: true,
        deprecatedApisCount: true,
        lastScanAt: true,
        nextScanAt: true,
      },
    }),
    // Graph node/edge counts computed inside Postgres instead of loading the JSON.
    prisma.$queryRaw<Array<{ id: string; nodes: number; edges: number }>>`
      SELECT id,
        COALESCE(jsonb_array_length(CASE WHEN jsonb_typeof("architectureGraph"->'nodes') = 'array'
          THEN "architectureGraph"->'nodes' END), 0)::int AS nodes,
        COALESCE(jsonb_array_length(CASE WHEN jsonb_typeof("architectureGraph"->'edges') = 'array'
          THEN "architectureGraph"->'edges' END), 0)::int AS edges
      FROM repository
      WHERE "userId" = ${userId}
    `,
    // Only the fields the findings table, counts, and timeline use (no code bodies).
    prisma.deprecationFinding.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        repositoryId: true,
        filePath: true,
        lineNumber: true,
        symbolName: true,
        deprecatedInVersion: true,
        replacementSymbol: true,
        status: true,
        createdAt: true,
        resolvedAt: true,
        repository: { select: { name: true, fullName: true, language: true } },
      },
    }),
    // Recent runs: the carousel shows 12, the timing and verification panels use them all.
    prisma.scanJob.findMany({
      where: { userId },
      orderBy: { startedAt: "desc" },
      take: RECENT_RUN_LIMIT,
      select: {
        id: true,
        repositoryId: true,
        status: true,
        stage: true,
        currentStageName: true,
        stageLogs: true,
        error: true,
        triggeredBy: true,
        summary: true,
        startedAt: true,
        completedAt: true,
        repository: {
          select: { name: true, fullName: true, defaultBranch: true, language: true },
        },
      },
    }),
    // Newest run of every repository, one small row each, for the table and review queue.
    loadLatestRunsByRepository(userId),
    prisma.scanJob.groupBy({ by: ["status"], where: { userId }, _count: { _all: true } }),
    prisma.scanJob.groupBy({ by: ["triggeredBy"], where: { userId }, _count: { _all: true } }),
    prisma.scanJob.findMany({
      where: { userId, startedAt: { gte: activitySince } },
      select: { status: true, startedAt: true, completedAt: true },
    }),
    // Pull request counts come from the database; only the 6 shown rows are loaded.
    prisma.pullRequest.groupBy({ by: ["source"], where: { userId }, _count: { _all: true } }),
    prisma.pullRequest.groupBy({ by: ["repositoryId"], where: { userId }, _count: { _all: true } }),
    prisma.pullRequest.findMany({
      where: { userId, createdAt: { gte: activitySince } },
      select: { createdAt: true },
    }),
    prisma.pullRequest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        repositoryId: true,
        number: true,
        url: true,
        title: true,
        source: true,
        filesChanged: true,
        createdAt: true,
        repository: { select: { name: true } },
      },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        title: true,
        message: true,
        type: true,
        read: true,
        actionUrl: true,
        actionLabel: true,
        createdAt: true,
      },
    }),
    prisma.notification.count({ where: { userId, read: false } }),
    prisma.agentStudioConversation.count({ where: { userId } }),
    prisma.conversation.count({ where: { userId } }),
    // Counts only: package lists and advisory cards stay on the Security Watch pages.
    prisma.vulnerabilityReport.findMany({
      where: { userId },
      select: {
        repositoryId: true,
        status: true,
        vulnerableCount: true,
        criticalCount: true,
        highCount: true,
        upgradeCount: true,
        downgradeCount: true,
        codeChangeCount: true,
        leaveAsIsCount: true,
        riskScore: true,
        scannedAt: true,
        repository: { select: { name: true, fullName: true } },
      },
      orderBy: { riskScore: "desc" },
    }),
  ]);

  // Recover runs that have made no stage progress for 10 minutes
  const staleJobIds: string[] = [];
  const staleOriginalStatuses: string[] = [];
  for (const job of rawJobs) {
    if (isStaleRun(job, serverTimestamp)) {
      staleJobIds.push(job.id);
      staleOriginalStatuses.push(job.status);
      job.status = "FAILED";
      job.error = job.error || STALE_RUN_ERROR;
    }
  }
  if (staleJobIds.length > 0) {
    await prisma.scanJob
      .updateMany({
        where: { id: { in: staleJobIds }, userId },
        data: { status: "FAILED", error: STALE_RUN_ERROR, completedAt: new Date(serverTimestamp) },
      })
      .catch(() => {});
  }

  const graphCountByRepo = new Map<string, { nodes: number; edges: number }>();
  for (const row of graphCounts) {
    graphCountByRepo.set(row.id, { nodes: Number(row.nodes) || 0, edges: Number(row.edges) || 0 });
  }

  // Count each repository/file/package once. Older sweeps could save duplicates;
  // the newest copy of each finding represents it.
  const findings: typeof rawFindings = [];
  const seenFindingKeys = new Set<string>();
  for (const f of rawFindings) {
    const key = `${f.repositoryId}::${f.filePath}::${f.symbolName}::${f.status === "PR_OPENED" ? "resolved" : "open"}`;
    if (seenFindingKeys.has(key)) continue;
    seenFindingKeys.add(key);
    findings.push(f);
  }

  const findingsByRepo = new Map<string, { pending: number; patched: number; prOpened: number }>();
  let pendingFindings = 0;
  let patchedFindings = 0;
  let prOpenedFindings = 0;
  for (const f of findings) {
    const bucket = findingsByRepo.get(f.repositoryId) ?? { pending: 0, patched: 0, prOpened: 0 };
    if (f.status === "PR_OPENED") {
      prOpenedFindings++;
      bucket.prOpened++;
    } else if (f.status === "PATCHED") {
      patchedFindings++;
      bucket.patched++;
    } else {
      pendingFindings++;
      bucket.pending++;
    }
    findingsByRepo.set(f.repositoryId, bucket);
  }

  const prCountByRepo = new Map<string, number>();
  for (const row of prRepoCounts) prCountByRepo.set(row.repositoryId, row._count._all);

  // Latest run per repository. A run recovered as stale above carries its new status.
  const recoveredStatus = new Set(staleJobIds);
  const latestJobByRepo = latestRunByRepo;
  for (const job of latestJobByRepo.values()) {
    if (recoveredStatus.has(job.id)) job.status = "FAILED";
  }
  const repoNameById = new Map(rawRepos.map((r) => [r.id, { name: r.name, fullName: r.fullName }]));

  let totalGraphNodes = 0;
  let totalGraphEdges = 0;
  let totalOutdatedDeps = 0;
  let scannedReposCount = 0;
  let healthSum = 0;
  let cronEnabledCount = 0;
  let onPushReposCount = 0;
  let nextRun: DashboardNextRun | null = null;

  const repositories: DashboardRepoSummary[] = rawRepos.map((repo) => {
    const counts_ = graphCountByRepo.get(repo.id) ?? { nodes: 0, edges: 0 };
    const graphCounts = { nodes: counts_.nodes, edges: counts_.edges };
    totalGraphNodes += graphCounts.nodes;
    totalGraphEdges += graphCounts.edges;
    totalOutdatedDeps += repo.outdatedDepsCount ?? 0;

    const isScanned = Boolean(repo.lastScanAt);
    if (isScanned) {
      scannedReposCount++;
      healthSum += repo.healthScore;
    }
    if (repo.scanEnabled) {
      cronEnabledCount++;
      if (repo.scanFrequency === "webhook") {
        onPushReposCount++;
      } else if (repo.nextScanAt && (!nextRun || repo.nextScanAt.toISOString() < nextRun.at)) {
        nextRun = { repositoryId: repo.id, repoName: repo.name, at: repo.nextScanAt.toISOString() };
      }
    }

    const counts = findingsByRepo.get(repo.id) ?? { pending: 0, patched: 0, prOpened: 0 };
    const lastJob = latestJobByRepo.get(repo.id);

    return {
      id: repo.id,
      name: repo.name,
      fullName: repo.fullName,
      defaultBranch: repo.defaultBranch || "main",
      language: repo.language || "TypeScript",
      scanEnabled: repo.scanEnabled,
      scanFrequency: repo.scanFrequency,
      scanHour: repo.scanHour,
      scanMinute: repo.scanMinute,
      scanAmPm: repo.scanAmPm,
      healthScore: repo.healthScore,
      isScanned,
      outdatedDepsCount: repo.outdatedDepsCount ?? 0,
      deprecatedApisCount: repo.deprecatedApisCount ?? 0,
      activeFindingCount: counts.pending + counts.patched,
      patchedFindingCount: counts.patched,
      prOpenedCount: counts.prOpened,
      pullRequestCount: prCountByRepo.get(repo.id) ?? 0,
      graphNodeCount: graphCounts.nodes,
      graphEdgeCount: graphCounts.edges,
      lastScanAt: repo.lastScanAt ? repo.lastScanAt.toISOString() : null,
      nextScanAt: repo.nextScanAt ? repo.nextScanAt.toISOString() : null,
      lastRunId: lastJob?.id ?? null,
      lastRunStatus: lastJob?.status ?? null,
      lastRunAt: lastJob ? (lastJob.completedAt ?? lastJob.startedAt).toISOString() : null,
    };
  });

  const globalHealthScore = scannedReposCount > 0 ? Math.round(healthSum / scannedReposCount) : null;

  // All-time run counts straight from the database (stale recoveries applied above)
  const statusTotals = new Map<string, number>();
  for (const row of statusCounts) statusTotals.set(row.status, row._count._all);
  // groupBy ran before recovery; move recovered runs from their active status to FAILED.
  for (const original of staleOriginalStatuses) {
    statusTotals.set(original, Math.max(0, (statusTotals.get(original) ?? 0) - 1));
    statusTotals.set("FAILED", (statusTotals.get("FAILED") ?? 0) + 1);
  }
  const prOpenedScanJobs = statusTotals.get("COMPLETED") ?? 0;
  const stagedScanJobs = statusTotals.get("STAGED") ?? 0;
  const failedScanJobs = statusTotals.get("FAILED") ?? 0;
  const runningScanJobs = (statusTotals.get("RUNNING") ?? 0) + (statusTotals.get("QUEUED") ?? 0);
  const completedScanJobs = prOpenedScanJobs + stagedScanJobs;
  const totalScanJobs = Array.from(statusTotals.values()).reduce((a, b) => a + b, 0);
  const finishedCount = completedScanJobs + failedScanJobs;
  const sweepSuccessRate = finishedCount > 0 ? Math.round((completedScanJobs / finishedCount) * 100) : null;

  const sweepTriggers: Record<string, number> = {};
  for (const row of triggerCounts) sweepTriggers[row.triggeredBy] = row._count._all;

  // Run and stage timing from the most recent RECENT_RUN_LIMIT runs
  let runMsSum = 0;
  let runSamples = 0;
  const stageSums = [0, 0, 0, 0, 0];
  const stageMax = [0, 0, 0, 0, 0];
  const stageSamples = [0, 0, 0, 0, 0];
  let e2bRuns = 0;
  let staticRuns = 0;
  let selfHealedRuns = 0;
  let failedVerificationRuns = 0;

  for (const job of rawJobs) {
    if (isSuccessfulRunStatus(job.status) && job.completedAt) {
      runMsSum += Math.max(0, job.completedAt.getTime() - job.startedAt.getTime());
      runSamples++;
    }
    for (let stageId = 1; stageId <= 5; stageId++) {
      const entry = readStageEntry(job.stageLogs, stageId);
      if (!entry || (entry.status !== "completed" && entry.status !== "staged")) continue;
      const ms = getStageDurationMs(entry);
      if (ms === null) continue;
      stageSums[stageId - 1] += ms;
      stageSamples[stageId - 1]++;
      stageMax[stageId - 1] = Math.max(stageMax[stageId - 1], ms);
    }
    const step4 = readStageEntry(job.stageLogs, 4);
    // attempts 0 means Stage 4 had no changed files to verify, so it ran in neither mode.
    if (step4 && (step4.status === "completed" || step4.status === "failed") && step4.attempts !== 0) {
      const tools = Array.isArray(step4.toolCalls) ? step4.toolCalls : [];
      const mode = step4.verificationMode ?? (tools.includes("e2b_cloud_sandbox") ? "e2b" : "static_ast");
      if (mode === "e2b") e2bRuns++;
      else staticRuns++;
      if ((step4.attempts ?? 1) > 1 || tools.includes("ai_self_healing_fixer")) selfHealedRuns++;
      if (step4.status === "failed") failedVerificationRuns++;
    }
  }

  const stages: DashboardStageTiming[] = stageSums.map((sum, i) => ({
    stageId: i + 1,
    avgMs: stageSamples[i] > 0 ? Math.round(sum / stageSamples[i]) : null,
    maxMs: stageSamples[i] > 0 ? stageMax[i] : null,
    samples: stageSamples[i],
  }));

  // Staged runs that are still each repository's latest run and still awaiting review
  const awaitingReview: DashboardAwaitingReviewItem[] = [];
  for (const job of latestJobByRepo.values()) {
    if (job.status !== "STAGED") continue;
    const repoNames = repoNameById.get(job.repositoryId);
    awaitingReview.push({
      jobId: job.id,
      repositoryId: job.repositoryId,
      repoName: repoNames?.name || "Unknown",
      repoFullName: repoNames?.fullName || "Unknown",
      stagedAt: (job.completedAt ?? job.startedAt).toISOString(),
      patchCount: findingsByRepo.get(job.repositoryId)?.patched ?? 0,
    });
  }
  awaitingReview.sort((a, b) => (a.stagedAt < b.stagedAt ? 1 : -1));

  // Pull requests
  const bySource: Record<PullRequestSourceKey, number> = {
    PIPELINE: 0,
    REVIEW: 0,
    AGENT_STUDIO: 0,
    SECURITY: 0,
    EARLIER: 0,
  };
  let totalPullRequests = 0;
  for (const row of prSourceCounts) {
    const key = (row.source in bySource ? row.source : "EARLIER") as PullRequestSourceKey;
    bySource[key] += row._count._all;
    totalPullRequests += row._count._all;
  }
  const recentPullRequests: DashboardPullRequestItem[] = rawRecentPullRequests.map((pr) => ({
    id: pr.id,
    repositoryId: pr.repositoryId,
    repoName: pr.repository?.name || "Unknown",
    number: pr.number,
    url: pr.url,
    title: pr.title,
    source: pr.source,
    filesChanged: pr.filesChanged,
    createdAt: pr.createdAt.toISOString(),
  }));

  // Raw activity for the browser's local-day timeline
  const sinceMs = activitySince.getTime();
  const activity: DashboardActivityEvents = {
    sweeps: activityJobs
      .filter((j) => isSuccessfulRunStatus(j.status) || j.status === "FAILED")
      .map((j) => ({
        t: (j.completedAt ?? j.startedAt).getTime(),
        outcome: isSuccessfulRunStatus(j.status) ? ("success" as const) : ("failed" as const),
      })),
    flagged: findings.filter((f) => f.createdAt.getTime() >= sinceMs).map((f) => f.createdAt.getTime()),
    resolved: findings
      .filter((f) => f.status === "PR_OPENED" && f.resolvedAt && f.resolvedAt.getTime() >= sinceMs)
      .map((f) => (f.resolvedAt as Date).getTime()),
    prs: recentPrDates
      .filter((pr) => pr.createdAt.getTime() >= sinceMs)
      .map((pr) => pr.createdAt.getTime()),
  };

  const repoComparisonData: DashboardRepoComparisonPoint[] = repositories.map((repo) => {
    const counts = findingsByRepo.get(repo.id) ?? { pending: 0, patched: 0, prOpened: 0 };
    return {
      id: repo.id,
      name: repo.name,
      fullName: repo.fullName,
      scanned: repo.isScanned,
      healthScore: repo.isScanned ? repo.healthScore : 0,
      pending: counts.pending,
      patched: counts.patched,
      prOpened: counts.prOpened,
      totalFlags: counts.pending + counts.patched + counts.prOpened,
      outdatedDeps: repo.outdatedDepsCount,
      graphNodes: repo.graphNodeCount,
    };
  });

  // Ecosystem breakdown from real findings, or connected repo languages when there are none
  const ecosystemCounts = new Map<string, number>();
  if (findings.length > 0) {
    for (const f of findings) {
      const cat = classifyFindingEcosystem(f.filePath, f.repository?.language || "TypeScript");
      ecosystemCounts.set(cat, (ecosystemCounts.get(cat) ?? 0) + 1);
    }
  } else {
    for (const r of rawRepos) {
      const lang = r.language || "TypeScript";
      ecosystemCounts.set(lang, (ecosystemCounts.get(lang) ?? 0) + 1);
    }
  }
  const totalBreakdownCount = Array.from(ecosystemCounts.values()).reduce((a, b) => a + b, 0);
  const stackBreakdown: DashboardStackBreakdownItem[] = Array.from(ecosystemCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count], idx) => ({
      name,
      count,
      percentage: totalBreakdownCount > 0 ? Math.round((count / totalBreakdownCount) * 100) : 0,
      color: STACK_COLORS[idx % STACK_COLORS.length],
    }));

  const recentFindings: DashboardFindingItem[] = findings.slice(0, 20).map((f) => ({
    id: f.id,
    repositoryId: f.repositoryId,
    repoName: f.repository?.name || "Unknown",
    repoFullName: f.repository?.fullName || "Unknown",
    filePath: f.filePath,
    lineNumber: f.lineNumber,
    symbolName: f.symbolName,
    deprecatedInVersion: f.deprecatedInVersion,
    replacementSymbol: f.replacementSymbol,
    status: f.status,
    createdAt: f.createdAt.toISOString(),
  }));

  const recentJobs: DashboardScanJobItem[] = rawJobs.slice(0, 12).map((j) => ({
    id: j.id,
    repositoryId: j.repositoryId,
    repoName: j.repository?.name || "Unknown",
    repoFullName: j.repository?.fullName || "Unknown",
    defaultBranch: j.repository?.defaultBranch || "main",
    language: j.repository?.language || "TypeScript",
    status: j.status,
    stage: j.stage,
    currentStageName: j.currentStageName,
    stageLogs:
      j.stageLogs && typeof j.stageLogs === "object" ? (j.stageLogs as Record<string, unknown>) : null,
    error: j.error,
    triggeredBy: j.triggeredBy,
    summary: j.summary,
    startedAt: j.startedAt.toISOString(),
    completedAt: j.completedAt ? j.completedAt.toISOString() : null,
  }));

  const recentNotifications: DashboardNotificationItem[] = rawNotifications.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type,
    read: n.read,
    actionUrl: n.actionUrl,
    actionLabel: n.actionLabel,
    createdAt: n.createdAt.toISOString(),
  }));

  let secAuditedRepos = 0;
  let secRunningScans = 0;
  let secVulnerablePackages = 0;
  let secCriticalCount = 0;
  let secHighCount = 0;
  let secUpgradeCount = 0;
  let secDowngradeCount = 0;
  let secCodeChangeCount = 0;
  let secLeaveAsIsCount = 0;
  let secLastAuditedAt: string | null = null;
  const atRiskRepos: DashboardSecurityAtRiskRepo[] = [];

  for (const rep of rawVulnReports) {
    if (rep.scannedAt) {
      secAuditedRepos++;
      const iso = rep.scannedAt.toISOString();
      if (!secLastAuditedAt || iso > secLastAuditedAt) secLastAuditedAt = iso;
    }
    if (rep.status === "RUNNING") secRunningScans++;
    secVulnerablePackages += rep.vulnerableCount;
    secCriticalCount += rep.criticalCount;
    secHighCount += rep.highCount;
    secUpgradeCount += rep.upgradeCount;
    secDowngradeCount += rep.downgradeCount;
    secCodeChangeCount += rep.codeChangeCount;
    secLeaveAsIsCount += rep.leaveAsIsCount;

    if (rep.vulnerableCount > 0 || rep.upgradeCount > 0 || rep.downgradeCount > 0) {
      atRiskRepos.push({
        repositoryId: rep.repositoryId,
        name: rep.repository?.name || "Unknown",
        fullName: rep.repository?.fullName || "Unknown",
        vulnerableCount: rep.vulnerableCount,
        criticalCount: rep.criticalCount,
        highCount: rep.highCount,
        upgradeCount: rep.upgradeCount,
        downgradeCount: rep.downgradeCount,
        codeChangeCount: rep.codeChangeCount,
        leaveAsIsCount: rep.leaveAsIsCount,
        riskScore: rep.riskScore,
        status: rep.status,
        scannedAt: rep.scannedAt ? rep.scannedAt.toISOString() : null,
      });
    }
  }

  return {
    serverTimestamp,
    metrics: {
      totalRepos: rawRepos.length,
      scannedReposCount,
      unscannedReposCount: rawRepos.length - scannedReposCount,
      cronEnabledCount,
      onPushReposCount,
      globalHealthScore,
      totalFindings: findings.length,
      pendingFindings,
      patchedFindings,
      prOpenedFindings,
      totalOutdatedDeps,
      totalGraphNodes,
      totalGraphEdges,
      totalScanJobs,
      runningScanJobs,
      completedScanJobs,
      prOpenedScanJobs,
      stagedScanJobs,
      failedScanJobs,
      sweepSuccessRate,
      studioConversations,
      sidebarConversations,
      unreadNotifications,
      nextRun,
    },
    pullRequests: {
      total: totalPullRequests,
      bySource,
      recent: recentPullRequests,
    },
    sweepTriggers,
    runTiming: {
      avgRunMs: runSamples > 0 ? Math.round(runMsSum / runSamples) : null,
      samples: runSamples,
      stages,
    },
    verification: {
      e2bRuns,
      staticRuns,
      selfHealedRuns,
      failedRuns: failedVerificationRuns,
    },
    awaitingReview: awaitingReview.slice(0, 6),
    securitySummary: {
      auditedRepos: secAuditedRepos,
      runningScans: secRunningScans,
      vulnerablePackages: secVulnerablePackages,
      criticalCount: secCriticalCount,
      highCount: secHighCount,
      upgradeCount: secUpgradeCount,
      downgradeCount: secDowngradeCount,
      codeChangeCount: secCodeChangeCount,
      leaveAsIsCount: secLeaveAsIsCount,
      lastAuditedAt: secLastAuditedAt,
      atRiskRepos: atRiskRepos.slice(0, 4),
    },
    repositories,
    activity,
    repoComparisonData,
    stackBreakdown,
    recentFindings,
    recentJobs,
    recentNotifications,
  };
}
