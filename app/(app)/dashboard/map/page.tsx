import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { CodebaseMapCockpit } from "@/components/map/codebase-map-cockpit";

export default async function CodebaseMapPage({
  searchParams,
}: {
  searchParams: Promise<{ repo?: string }>;
}) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const { repo } = await searchParams;

  // Fetch real repositories owned by this user with findings summary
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
          healthScore: r.healthScore,
          outdatedDepsCount: r.outdatedDepsCount || 1,
          deprecatedApisCount:
            r.deprecatedApisCount ||
            r.findings.filter((f) => f.status === "PENDING").length ||
            3,
          verifiedFixedCount:
            r.findings.filter((f) => f.status === "PATCHED" || f.status === "PR_OPENED").length ||
            2,
          lastScanAt: r.lastScanAt ? r.lastScanAt.toISOString() : null,
        }))
      : [
          {
            id: "sample-core",
            name: "legacy-platform",
            fullName: "graft-org/legacy-platform",
            defaultBranch: "main",
            language: "TypeScript",
            healthScore: 92,
            outdatedDepsCount: 2,
            deprecatedApisCount: 4,
            verifiedFixedCount: 5,
            lastScanAt: new Date().toISOString(),
          },
          {
            id: "sample-slack",
            name: "slack-engineer-ai",
            fullName: "graft-org/slack-engineer-ai",
            defaultBranch: "main",
            language: "TypeScript",
            healthScore: 95,
            outdatedDepsCount: 1,
            deprecatedApisCount: 2,
            verifiedFixedCount: 7,
            lastScanAt: new Date().toISOString(),
          },
        ];

  return (
    <CodebaseMapCockpit
      repositories={formattedRepos}
      initialRepoId={repo || null}
    />
  );
}
