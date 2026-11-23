import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { toClientSafeUser } from "@/lib/auth/client-user";
import { ConnectReposView } from "@/components/dashboard/connect-repos-view";

export default async function ConnectPage() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  // Only the fields the repository rows show. The GitHub token stays on the server;
  // the client receives a connected flag instead.
  const [user, repositories] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        githubUsername: true,
        githubAccessToken: true,
      },
    }),
    prisma.repository.findMany({
      where: { userId: session.user.id },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        language: true,
        scanEnabled: true,
      },
    }),
  ]);

  if (!user) {
    redirect("/login");
  }

  return <ConnectReposView user={toClientSafeUser(user)} initialRepositories={repositories} />;
}
