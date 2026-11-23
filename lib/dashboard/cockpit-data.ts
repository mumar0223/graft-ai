import { prisma } from "@/lib/prisma";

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
  graphNodeCount: number;
  graphEdgeCount: number;
  lastScanAt: string | null;
  nextScanAt: string | null;
}

export interface DashboardTimelinePoint {
  dateKey: string;
  label: string;
  sweepsCompleted: number;
  sweepsFailed: number;
  findingsFlagged: number;
  findingsResolved: number;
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
  originalCode: string | null;
  proposedCode: string | null;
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
  toolCalls: string[];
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

export interface DashboardCockpitData {
  serverTimestamp: number;
  metrics: {
    totalRepos: number;
    scannedReposCount: number;
    unscannedReposCount: number;
    cronEnabledCount: number;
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
    completedScanJobs: number;
    failedScanJobs: number;
    sweepSuccessRate: number | null;
    studioConversations: number;
    sidebarConversations: number;
    unreadNotifications: number;
    nextScheduleSummary: string;
  };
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
  timelineData: DashboardTimelinePoint[];
  repoComparisonData: DashboardRepoComparisonPoint[];
  stackBreakdown: DashboardStackBreakdownItem[];
  recentFindings: DashboardFindingItem[];
  recentJobs: DashboardScanJobItem[];
  recentNotifications: DashboardNotificationItem[];
}

const STACK_COLORS = [
  "#FF2A5F",
  "#10B981",
  "#38BDF8",
  "#F59E0B",
  "#A855F7",
  "#F43F5E",
];

function extractGraphCounts(architectureGraph: unknown): { nodes: number; edges: number } {
  if (!architectureGraph || typeof architectureGraph !== "object") {
    return { nodes: 0, edges: 0 };
  }
  const graph = architectureGraph as Record<string, unknown>;
  const nodes = Array.isArray(graph.nodes) ? graph.nodes.length : 0;
  const edges = Array.isArray(graph.edges) ? graph.edges.length : 0;
  return { nodes, edges };
}

function formatScheduleLabel(repo: {
  scanEnabled: boolean;
  scanFrequency: string;
  scanHour: number;
  scanMinute: number;
  scanAmPm: string;
}): string {
  const hh = String(repo.scanHour ?? 12).padStart(2, "0");
  const mm = String(repo.scanMinute ?? 0).padStart(2, "0");
  const freq =
    repo.scanFrequency === "weekly"
      ? "Weekly"
      : repo.scanFrequency === "webhook"
      ? "On Push"
      : "Nightly";
  return `${freq} • ${hh}:${mm} ${repo.scanAmPm || "AM"}`;
}

function classifyFindingEcosystem(filePath: string, repoLang: string): string {
  const lower = (filePath || "").toLowerCase();
  if (lower.endsWith("package.json") || lower.endsWith("package-lock.json")) {
    return "Package Manifests";
  }
  if (lower.endsWith("requirements.txt") || lower.endsWith("pyproject.toml") || lower.endsWith(".py")) {
    return "Python Runtime";
  }
  if (lower.endsWith(".tsx") || lower.endsWith(".jsx")) {
    return "React / JSX Views";
  }
  if (lower.endsWith(".ts") || lower.endsWith(".mts") || lower.endsWith(".cts")) {
    return "TypeScript Modules";
  }
  if (lower.endsWith(".js") || lower.endsWith(".mjs") || lower.endsWith(".cjs")) {
    return "JavaScript Modules";
  }
  if (lower.endsWith("prisma") || lower.endsWith(".sql")) {
    return "Database & Prisma";
  }
  if (lower.endsWith(".go") || lower.endsWith("go.mod")) {
    return "Go Modules";
  }
  return repoLang || "Source Modules";
}

/**
 * Loads complete, real, strictly user-scoped telemetry from PostgreSQL for the Dashboard cockpit.
 */
export async function getDashboardCockpitData(userId: string): Promise<DashboardCockpitData> {
  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setHours(0, 0, 0, 0);
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);

  const serverTimestamp = Date.now();
  const staleThreshold = serverTimestamp - 3 * 60 * 1000;

  const [
    rawRepos,
    rawFindings,
    rawJobs,
    rawNotifications,
    unreadNotifications,
    studioConversations,
    sidebarConversations,
    rawVulnReports,
  ] = await Promise.all([
    prisma.repository.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.deprecationFinding.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: {
        repository: { select: { id: true, name: true, fullName: true, language: true } },
      },
    }),
    prisma.scanJob.findMany({
      where: { userId },
      orderBy: { startedAt: "desc" },
      take: 100,
      include: {
        repository: {
          select: { id: true, name: true, fullName: true, defaultBranch: true, language: true },
        },
      },
    }),
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.notification.count({
      where: { userId, read: false },
    }),
    prisma.agentStudioConversation.count({ where: { userId } }),
    prisma.conversation.count({ where: { userId } }),
    prisma.vulnerabilityReport.findMany({
      where: { userId },
      include: {
        repository: { select: { id: true, name: true, fullName: true } },
      },
      orderBy: { riskScore: "desc" },
    }),
  ]);

  // Auto-recover stale active scan jobs (> 3 mins) consistently during SSR
  const staleJobIds: string[] = [];
  for (const job of rawJobs) {
    if (
      (job.status === "RUNNING" || job.status === "QUEUED") &&
      job.startedAt.getTime() < staleThreshold
    ) {
      staleJobIds.push(job.id);
      job.status = "FAILED";
      job.error = job.error || "Execution timeout exceeded. Sweep can be re-run.";
    }
  }
  if (staleJobIds.length > 0) {
    await prisma.scanJob
      .updateMany({
        where: { id: { in: staleJobIds } },
        data: { status: "FAILED", error: "Execution timeout exceeded. Sweep can be re-run." },
      })
      .catch(() => {});
  }

  const findingsByRepo = new Map<
    string,
    { pending: number; patched: number; prOpened: number }
  >();
  let pendingFindings = 0;
  let patchedFindings = 0;
  let prOpenedFindings = 0;

  for (const f of rawFindings) {
    const bucket = findingsByRepo.get(f.repositoryId) ?? {
      pending: 0,
      patched: 0,
      prOpened: 0,
    };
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

  let totalGraphNodes = 0;
  let totalGraphEdges = 0;
  let totalOutdatedDeps = 0;
  let scannedReposCount = 0;
  let healthSum = 0;
  let cronEnabledCount = 0;

  const repositories: DashboardRepoSummary[] = rawRepos.map((repo) => {
    const graphCounts = extractGraphCounts(repo.architectureGraph);
    totalGraphNodes += graphCounts.nodes;
    totalGraphEdges += graphCounts.edges;
    totalOutdatedDeps += repo.outdatedDepsCount ?? 0;

    const isScanned = Boolean(repo.lastScanAt);
    if (isScanned) {
      scannedReposCount++;
      healthSum += repo.healthScore;
    }
    if (repo.scanEnabled) cronEnabledCount++;

    const counts = findingsByRepo.get(repo.id) ?? { pending: 0, patched: 0, prOpened: 0 };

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
      graphNodeCount: graphCounts.nodes,
      graphEdgeCount: graphCounts.edges,
      lastScanAt: repo.lastScanAt ? repo.lastScanAt.toISOString() : null,
      nextScanAt: repo.nextScanAt ? repo.nextScanAt.toISOString() : null,
    };
  });

  const globalHealthScore =
    scannedReposCount > 0 ? Math.round(healthSum / scannedReposCount) : null;

  let runningScanJobs = 0;
  let completedScanJobs = 0;
  let failedScanJobs = 0;
  for (const job of rawJobs) {
    if (job.status === "RUNNING" || job.status === "QUEUED") runningScanJobs++;
    else if (job.status === "COMPLETED") completedScanJobs++;
    else if (job.status === "FAILED") failedScanJobs++;
  }

  const finishedCount = completedScanJobs + failedScanJobs;
  const sweepSuccessRate =
    finishedCount > 0 ? Math.round((completedScanJobs / finishedCount) * 100) : null;

  const firstEnabledRepo = rawRepos.find((r) => r.scanEnabled);
  const nextScheduleSummary =
    rawRepos.length === 0
      ? "No connected repositories"
      : firstEnabledRepo
      ? formatScheduleLabel(firstEnabledRepo)
      : "All schedules paused";

  // Build 14 real daily buckets (local UTC/date string normalized)
  const timelineMap = new Map<string, DashboardTimelinePoint>();
  for (let i = 0; i < 14; i++) {
    const d = new Date(fourteenDaysAgo);
    d.setDate(fourteenDaysAgo.getDate() + i);
    const dateKey = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    timelineMap.set(dateKey, {
      dateKey,
      label,
      sweepsCompleted: 0,
      sweepsFailed: 0,
      findingsFlagged: 0,
      findingsResolved: 0,
    });
  }

  for (const job of rawJobs) {
    const key = job.startedAt.toISOString().slice(0, 10);
    const point = timelineMap.get(key);
    if (!point) continue;
    if (job.status === "COMPLETED") point.sweepsCompleted++;
    else if (job.status === "FAILED") point.sweepsFailed++;
  }

  for (const f of rawFindings) {
    const key = f.createdAt.toISOString().slice(0, 10);
    const point = timelineMap.get(key);
    if (!point) continue;
    point.findingsFlagged++;
    if (f.status === "PATCHED" || f.status === "PR_OPENED") {
      point.findingsResolved++;
    }
  }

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

  // Compute real ecosystem/stack breakdown strictly from actual findings or connected repo languages
  const ecosystemCounts = new Map<string, number>();
  if (rawFindings.length > 0) {
    for (const f of rawFindings) {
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

  const recentFindings: DashboardFindingItem[] = rawFindings.slice(0, 20).map((f) => ({
    id: f.id,
    repositoryId: f.repositoryId,
    repoName: f.repository?.name || "Unknown",
    repoFullName: f.repository?.fullName || "Unknown",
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
      j.stageLogs && typeof j.stageLogs === "object"
        ? (j.stageLogs as Record<string, unknown>)
        : null,
    toolCalls: Array.isArray(j.toolCalls) ? (j.toolCalls as string[]) : [],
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
      globalHealthScore,
      totalFindings: rawFindings.length,
      pendingFindings,
      patchedFindings,
      prOpenedFindings,
      totalOutdatedDeps,
      totalGraphNodes,
      totalGraphEdges,
      totalScanJobs: rawJobs.length,
      runningScanJobs,
      completedScanJobs,
      failedScanJobs,
      sweepSuccessRate,
      studioConversations,
      sidebarConversations,
      unreadNotifications,
      nextScheduleSummary,
    },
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
    timelineData: Array.from(timelineMap.values()),
    repoComparisonData,
    stackBreakdown,
    recentFindings,
    recentJobs,
    recentNotifications,
  };
}

