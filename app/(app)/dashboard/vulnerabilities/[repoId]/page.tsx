import { notFound, redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { getRepoVulnerabilityDetailData } from "@/lib/security/vulnerability-queries";
import { RepoVulnerabilityDetail } from "@/components/vulnerabilities/repo-vulnerability-detail";

export const dynamic = "force-dynamic";

export default async function RepoVulnerabilityPage({
  params,
}: {
  params: Promise<{ repoId: string }>;
}) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const { repoId } = await params;
  const initialData = await getRepoVulnerabilityDetailData(session.user.id, repoId);

  if (!initialData) {
    notFound();
  }

  return <RepoVulnerabilityDetail initialData={initialData} />;
}

