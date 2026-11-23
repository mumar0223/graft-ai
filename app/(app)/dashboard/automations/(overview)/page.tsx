import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { AutomationsMainView } from "@/components/dashboard/automations-main-view";

interface AutomationsPageProps {
  searchParams: Promise<{ repo?: string }>;
}

export default async function AutomationsPage({ searchParams }: AutomationsPageProps) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const { repo: initialRepoId } = await searchParams;

  // Fetch repositories owned by this user
  const repositories = await prisma.repository.findMany({
    where: { userId: session.user.id },
    select: {
      id: true,
      name: true,
      fullName: true,
      defaultBranch: true,
      language: true,
      scanEnabled: true,
      scanFrequency: true,
      scanHour: true,
      scanMinute: true,
      scanSecond: true,
      scanAmPm: true,
      scanDayOfWeek: true,
      scanDayOfMonth: true,
      autoPauseAfterRun: true,
      healthScore: true,
      lastScanAt: true,
      nextScanAt: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  const formattedRepos = repositories.map((r) => ({
    id: r.id,
    name: r.name,
    fullName: r.fullName,
    defaultBranch: r.defaultBranch || "main",
    language: r.language || "TypeScript",
    scanEnabled: r.scanEnabled,
    scanFrequency: r.scanFrequency || "nightly",
    scanHour: r.scanHour ?? 12,
    scanMinute: r.scanMinute ?? 0,
    scanSecond: r.scanSecond ?? 0,
    scanAmPm: r.scanAmPm || "AM",
    scanDayOfWeek: r.scanDayOfWeek || "Sunday",
    scanDayOfMonth: r.scanDayOfMonth ?? 1,
    autoPauseAfterRun: r.autoPauseAfterRun ?? false,
    healthScore: r.healthScore,
    lastScanAt: r.lastScanAt ? r.lastScanAt.toISOString() : null,
    nextScanAt: r.nextScanAt ? r.nextScanAt.toISOString() : null,
  }));

  return (
    <AutomationsMainView
      repositories={formattedRepos}
      initialRepoId={initialRepoId}
    />
  );
}
