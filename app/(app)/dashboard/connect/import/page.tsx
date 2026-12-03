import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ImportReposView } from "@/components/dashboard/import-repos-view";
import { getGitHubAppSlug, listGitHubReposForUser } from "@/lib/github/app-install";
import { logSafeError } from "@/lib/http/safe-error";

export default async function ImportPage() {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      githubAccessToken: true,
      githubUsername: true,
    },
  });
  if (!user?.githubAccessToken) {
    redirect("/dashboard/connect");
  }

  // Only repositories inside the user's GitHub App installations, so every
  // listed repository can also be pushed to.
  const result = await listGitHubReposForUser(user.githubAccessToken);
  if (!result.ok && result.status === 401) {
    // Token was revoked on GitHub.
    await prisma.user.update({
      where: { id: user.id },
      data: { githubAccessToken: null },
      select: { id: true },
    });
    redirect("/dashboard/connect");
  }
  if (!result.ok) {
    logSafeError("Import page GitHub repository list", { name: "GitHubError", code: String(result.status) });
  }

  const gitHubRepos = result.ok
    ? result.repositories.map((r) => ({
        id: r.id,
        name: r.name,
        fullName: r.fullName,
        private: r.private,
        htmlUrl: r.htmlUrl,
        description: r.description,
        language: r.language,
        defaultBranch: r.defaultBranch,
        updatedAt: r.updatedAt,
      }))
    : [];

  const existing = await prisma.repository.findMany({
    where: { userId: user.id },
    select: { fullName: true },
  });
  const connectedFullNames = existing.map((r) => r.fullName);

  return (
    <ImportReposView
      initialGitHubRepos={gitHubRepos}
      connectedFullNames={connectedFullNames}
      githubUsername={user.githubUsername || "connected-user"}
      canInstallOnMoreRepos={getGitHubAppSlug() !== null}
      appInstalled={result.ok ? result.installed : null}
      loadFailed={!result.ok}
    />
  );
}
