import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { AutomationsPipelineView } from "@/components/dashboard/automations-pipeline-view";

interface PipelinePageProps {
  searchParams: Promise<{ repo?: string }>;
}

export default async function AutomationsPipelinePage({ searchParams }: PipelinePageProps) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const { repo: repoId } = await searchParams;

  const repo = repoId
    ? await prisma.repository.findFirst({
        where: { id: repoId, userId: session.user.id },
      })
    : await prisma.repository.findFirst({
        where: { userId: session.user.id },
        orderBy: { updatedAt: "desc" },
      });

  if (!repo) {
    redirect("/dashboard/automations");
  }

  return (
    <AutomationsPipelineView
      repository={{
        id: repo.id,
        name: repo.name,
        fullName: repo.fullName,
        defaultBranch: repo.defaultBranch || "main",
        language: repo.language || "TypeScript",
      }}
    />
  );
}

