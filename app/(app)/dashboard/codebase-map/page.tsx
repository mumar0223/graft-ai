import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { CodebaseMapCockpit } from "@/components/map/codebase-map-cockpit";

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

  // Fetch real repositories owned by this user with findings summary and saved graph data
  const repositories = await prisma.repository.findMany({
    where: { userId: session.user.id },
    select: {
      id: true,
      name: true,
      fullName: true,
      defaultBranch: true,
      language: true,
      healthScore: true,
      outdatedDepsCount: true,
      deprecatedApisCount: true,
      architectureGraph: true,
      fileTree: true,
      lastScanAt: true,
      findings: {
        select: {
          id: true,
          status: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const formattedRepos =
    repositories.length > 0
      ? repositories.map((r) => ({
          id: r.id,
          name: r.name,
          fullName: r.fullName,
          defaultBranch: r.defaultBranch || "main",
          language: r.language || "TypeScript",
          healthScore: r.lastScanAt ? r.healthScore : null,
          outdatedDepsCount: r.lastScanAt ? (r.outdatedDepsCount || 0) : 0,
          deprecatedApisCount: r.lastScanAt
            ? (r.deprecatedApisCount || r.findings.filter((f) => f.status === "PENDING").length)
            : 0,
          verifiedFixedCount: r.lastScanAt
            ? r.findings.filter((f) => f.status === "PATCHED" || f.status === "PR_OPENED").length
            : 0,
          lastScanAt: r.lastScanAt ? r.lastScanAt.toISOString() : null,
          architectureGraph: (r.architectureGraph as any) || null,
          fileTree: (r.fileTree as any) || null,
        }))
      : [];

  const selectedRepo = repo
    ? formattedRepos.find((r) => r.id === repo)
    : null;

  const savedNodes = (selectedRepo?.architectureGraph as any)?.nodes;
  const isOldMock =
    !savedNodes ||
    !Array.isArray(savedNodes) ||
    savedNodes.length < 15 ||
    savedNodes.some((n: any) => n.name === ".gitignore" || n.name === "checkout.tsx" || n.z === undefined);

  const initialMapData =
    selectedRepo?.architectureGraph && selectedRepo?.fileTree && !isOldMock
      ? {
          graph: selectedRepo.architectureGraph,
          fileTree: selectedRepo.fileTree,
        }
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
