import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { CodebaseMapCockpit } from "@/components/map/codebase-map-cockpit";

type SavedGraph = { nodes: Array<{ name?: string; z?: number }>; edges: unknown[] };
type InitialMapData = NonNullable<React.ComponentProps<typeof CodebaseMapCockpit>["initialMapData"]>;

export default async function CodebaseMapPage({
  searchParams,
}: {
  searchParams: Promise<{ repo?: string; chatId?: string }>;
}) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const { repo, chatId } = await searchParams;
  const userId = session.user.id;

  // The grid needs only names and counts. The saved graph and file tree load only for
  // the one repository opened with ?repo=<id>; the cockpit fetches others on demand
  // from /api/repositories/[id]/map.
  const [repositories, findingCounts, selectedMap] = await Promise.all([
    prisma.repository.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        language: true,
        healthScore: true,
        outdatedDepsCount: true,
        deprecatedApisCount: true,
        lastScanAt: true,
        scanEnabled: true,
        scanFrequency: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.deprecationFinding.groupBy({
      by: ["repositoryId", "status"],
      where: { userId },
      _count: { _all: true },
    }),
    repo
      ? prisma.repository.findFirst({
          where: { id: repo, userId },
          select: { architectureGraph: true, fileTree: true },
        })
      : Promise.resolve(null),
  ]);

  const countsByRepo = new Map<string, { pending: number; fixed: number }>();
  for (const row of findingCounts) {
    const entry = countsByRepo.get(row.repositoryId) ?? { pending: 0, fixed: 0 };
    if (row.status === "PENDING") entry.pending += row._count._all;
    if (row.status === "PATCHED" || row.status === "PR_OPENED") entry.fixed += row._count._all;
    countsByRepo.set(row.repositoryId, entry);
  }

  const formattedRepos = repositories.map((r) => {
    const counts = countsByRepo.get(r.id) ?? { pending: 0, fixed: 0 };
    return {
      id: r.id,
      name: r.name,
      fullName: r.fullName,
      defaultBranch: r.defaultBranch || "main",
      language: r.language ?? null,
      scanEnabled: r.scanEnabled,
      scanFrequency: r.scanFrequency,
      healthScore: r.lastScanAt ? r.healthScore : null,
      outdatedDepsCount: r.lastScanAt ? r.outdatedDepsCount || 0 : 0,
      deprecatedApisCount: r.lastScanAt ? r.deprecatedApisCount || counts.pending : 0,
      verifiedFixedCount: r.lastScanAt ? counts.fixed : 0,
      lastScanAt: r.lastScanAt ? r.lastScanAt.toISOString() : null,
    };
  });

  const savedGraph = selectedMap?.architectureGraph as SavedGraph | null | undefined;
  const savedNodes = savedGraph?.nodes;
  const isOldMock =
    !savedNodes ||
    !Array.isArray(savedNodes) ||
    savedNodes.length === 0 ||
    savedNodes.some((n) => n.name === ".gitignore" || n.name === "checkout.tsx" || n.z === undefined);

  const initialMapData: InitialMapData | null =
    selectedMap?.architectureGraph && selectedMap?.fileTree && !isOldMock
      ? ({
          graph: selectedMap.architectureGraph,
          fileTree: selectedMap.fileTree,
        } as unknown as InitialMapData)
      : null;

  return (
    <CodebaseMapCockpit
      repositories={formattedRepos}
      initialRepoId={repo || null}
      initialChatId={chatId || null}
      initialMapData={initialMapData}
    />
  );
}
