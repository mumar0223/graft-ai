import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ProfileMainView } from "@/components/dashboard/profile-main-view";

export default async function ProfilePage() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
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
  });

  if (!user) {
    redirect("/login");
  }

  const [repoCount, findingsCount, scansCount] = await Promise.all([
    prisma.repository.count({ where: { userId: user.id } }),
    prisma.deprecationFinding.count({ where: { userId: user.id } }),
    prisma.scanJob.count({ where: { userId: user.id } }),
  ]);

  return (
    <ProfileMainView
      user={{
        ...user,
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

