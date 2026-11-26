import { prisma } from "@/lib/prisma";

export interface WorkspaceNavRoute {
  title: string;
  category: string;
  url: string;
  description: string;
}

export const WORKSPACE_NAVIGATION_ROUTES: WorkspaceNavRoute[] = [
  {
    title: "Dashboard Overview",
    category: "Navigation",
    url: "/dashboard",
    description: "Real-time health telemetry and AST sweep progress",
  },
  {
    title: "Agent Studio",
    category: "Navigation",
    url: "/dashboard/agent-studio",
    description: "Autonomous swarm orchestration and codebase modernization workspace",
  },
  {
    title: "Connect Repositories",
    category: "Navigation",
    url: "/dashboard/connect",
    description: "Link GitHub repositories and manage personal tokens",
  },
  {
    title: "Codebase Map",
    category: "Navigation",
    url: "/dashboard/codebase-map",
    description: "Interactive AST dependency topology and architecture",
  },
  {
    title: "Nightly Automations",
    category: "Navigation",
    url: "/dashboard/automations",
    description: "Cron execution schedules and autonomous sweep runners",
  },
  {
    title: "Migration Studio",
    category: "Navigation",
    url: "/dashboard/migration-studio",
    description: "Side-by-side interactive codemod and unified diff studio",
  },
  {
    title: "Developer Profile",
    category: "Navigation",
    url: "/dashboard/profile",
    description: "Manage avatar, GitHub OAuth bindings, and personal credentials",
  },
  {
    title: "Settings & Appearance",
    category: "Navigation",
    url: "/dashboard/settings",
    description: "Theme appearance, color accent palette, and sandbox controls",
  },
];

/** Unscanned repositories report no health score or counters in search results. */
function toSearchRepository<
  T extends { healthScore: number; outdatedDepsCount: number; deprecatedApisCount: number; lastScanAt: Date | null },
>({ lastScanAt, ...r }: T) {
  return {
    ...r,
    healthScore: lastScanAt ? r.healthScore : null,
    outdatedDepsCount: lastScanAt ? r.outdatedDepsCount : 0,
    deprecatedApisCount: lastScanAt ? r.deprecatedApisCount : 0,
  };
}
/**
 * Shared user-scoped workspace search across connected repositories, deprecation findings,
 * scan jobs (when requested), and app navigation pages.
 */
export async function searchWorkspaceEntities(opts: {
  userId: string;
  query: string;
  includeScanJobs?: boolean;
  limit?: number;
}) {
  const q = (opts.query || "").trim();
  const take = Math.min(Math.max(opts.limit ?? 6, 1), 15);

  if (!q) {
    const repositories = await prisma.repository.findMany({
      where: { userId: opts.userId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        language: true,
        healthScore: true,
        lastScanAt: true,
        outdatedDepsCount: true,
        deprecatedApisCount: true,
      },
      take,
    });

    return {
      repositories: repositories.map(toSearchRepository),
      findings: [],
      scanJobs: [],
      navigation: WORKSPACE_NAVIGATION_ROUTES.slice(0, 4),
    };
  }

  const [repositories, findings, scanJobs] = await Promise.all([
    prisma.repository.findMany({
      where: {
        userId: opts.userId,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { fullName: { contains: q, mode: "insensitive" } },
          { language: { contains: q, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        language: true,
        healthScore: true,
        lastScanAt: true,
        outdatedDepsCount: true,
        deprecatedApisCount: true,
      },
      take,
    }),

    prisma.deprecationFinding.findMany({
      where: {
        userId: opts.userId,
        OR: [
          { symbolName: { contains: q, mode: "insensitive" } },
          { filePath: { contains: q, mode: "insensitive" } },
          { replacementSymbol: { contains: q, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        symbolName: true,
        filePath: true,
        lineNumber: true,
        replacementSymbol: true,
        status: true,
        repositoryId: true,
        repository: {
          select: {
            name: true,
            fullName: true,
          },
        },
      },
      take,
    }),

    opts.includeScanJobs
      ? prisma.scanJob.findMany({
          where: {
            userId: opts.userId,
            OR: [
              { summary: { contains: q, mode: "insensitive" } },
              { currentStageName: { contains: q, mode: "insensitive" } },
              { status: { contains: q, mode: "insensitive" } },
            ],
          },
          orderBy: { startedAt: "desc" },
          select: {
            id: true,
            status: true,
            stage: true,
            currentStageName: true,
            summary: true,
            startedAt: true,
            repository: {
              select: {
                name: true,
                fullName: true,
              },
            },
          },
          take,
        })
      : Promise.resolve([]),
  ]);

  const lowerQ = q.toLowerCase();
  const navigation = WORKSPACE_NAVIGATION_ROUTES.filter(
    (nav) =>
      nav.title.toLowerCase().includes(lowerQ) ||
      nav.description.toLowerCase().includes(lowerQ)
  );

  return {
    repositories: repositories.map(toSearchRepository),
    findings,
    scanJobs,
    navigation,
  };
}

