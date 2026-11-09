import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ConnectReposView } from "@/components/dashboard/connect-repos-view";

export default async function ConnectPage() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  // Fetch full user record to verify GitHub connection state
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      githubUsername: true,
      githubAccessToken: true,
    },
  });

  if (!user) {
    redirect("/login");
  }

  // Strictly user-centric: fetch repositories belonging to this user
  const repositories = await prisma.repository.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
  });

  const formattedRepos = repositories.map((r) => ({
    id: r.id,
    name: r.name,
    fullName: r.fullName,
    defaultBranch: r.defaultBranch,
    language: r.language,
    scanEnabled: r.scanEnabled,
    scanFrequency: r.scanFrequency,
    scanHour: r.scanHour,
    healthScore: r.healthScore,
    outdatedDepsCount: r.outdatedDepsCount,
    deprecatedApisCount: r.deprecatedApisCount,
    lastScanAt: r.lastScanAt ? r.lastScanAt.toISOString() : null,
  }));

  return (
    <ConnectReposView
      user={user}
      initialRepositories={formattedRepos}
    />
  );
}

