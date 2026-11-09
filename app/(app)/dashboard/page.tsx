import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { DashboardCockpit } from "@/components/dashboard/dashboard-cockpit";

export default async function DashboardPage() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  // Fetch repositories associated strictly with this user
  let repositories: Array<{
    id: string;
    name: string;
    fullName: string;
    defaultBranch: string;
    healthScore: number;
    scanFrequency: string;
  }> = [];

  try {
    repositories = await prisma.repository.findMany({
      where: { userId: session.user.id },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        healthScore: true,
        scanFrequency: true,
      },
      orderBy: { updatedAt: "desc" },
    });
  } catch (error) {
    console.warn("Could not query repositories directly, falling back to initialized state:", error);
  }

  return (
    <DashboardCockpit
      user={session.user}
      initialRepositories={repositories}
    />
  );
}
