import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ImportReposView } from "@/components/dashboard/import-repos-view";
import { getGitHubAppSlug } from "@/lib/github/app-install";

export default async function ImportPage() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  // Fetch user record with GitHub token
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

  // Fetch real repositories from GitHub REST API
  let gitHubRepos: Array<{
    id: string;
    name: string;
    fullName: string;
    private: boolean;
    htmlUrl: string;
    description?: string | null;
    language?: string | null;
    defaultBranch: string;
    updatedAt: string;
  }> = [];

  try {
    const res = await fetch("https://api.github.com/user/repos?sort=updated&per_page=100&type=all", {
      headers: {
        Authorization: `Bearer ${user.githubAccessToken}`,
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "GRAFT-Modernization-Engine",
      },
      next: { revalidate: 60 },
    });

    if (res.ok) {
      const data = await res.json();
      gitHubRepos = data.map((r: any) => ({
        id: String(r.id),
        name: r.name,
        fullName: r.full_name,
        private: r.private,
        htmlUrl: r.html_url,
        description: r.description,
        language: r.language || "TypeScript",
        defaultBranch: r.default_branch || "main",
        updatedAt: r.updated_at,
      }));
    } else if (res.status === 401) {
      // Token was revoked
      await prisma.user.update({
        where: { id: user.id },
        data: { githubAccessToken: null },
      });
      redirect("/dashboard/connect");
    }
  } catch (err) {
    console.error("Failed to fetch GitHub repos in SSR:", err);
  }

  // Fetch existing connected repository fullNames for this user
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
    />
  );
}

