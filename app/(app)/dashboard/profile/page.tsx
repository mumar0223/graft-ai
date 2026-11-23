import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ProfileMainView } from "@/components/dashboard/profile-main-view";

export default async function ProfilePage() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const userId = session.user.id;

  // All four reads in parallel. The token is read only to derive a boolean and is
  // never passed to the client component.
  const [user, repoCount, findingsCount, scansCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        githubUsername: true,
        githubAccessToken: true,
        bio: true,
        createdAt: true,
      },
    }),
    prisma.repository.count({ where: { userId } }),
    prisma.deprecationFinding.count({ where: { userId } }),
    prisma.scanJob.count({ where: { userId } }),
  ]);

  if (!user) {
    redirect("/login");
  }

  return (
    <ProfileMainView
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        githubUsername: user.githubUsername,
        bio: user.bio,
        hasGithubToken: Boolean(user.githubAccessToken),
        createdAtFormatted: new Intl.DateTimeFormat("en-US", {
          month: "short",
          year: "numeric",
        }).format(new Date(user.createdAt)),
      }}
      stats={{
        reposCount: repoCount,
        findingsCount,
        scansCount,
      }}
    />
  );
}
