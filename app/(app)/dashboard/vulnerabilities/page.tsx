import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { getVulnerabilityHubData } from "@/lib/security/vulnerability-queries";
import { SecurityWatchHub } from "@/components/vulnerabilities/security-watch-hub";

export const dynamic = "force-dynamic";

export default async function VulnerabilitiesPage() {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const initialData = await getVulnerabilityHubData(session.user.id);

  return <SecurityWatchHub initialData={initialData} />;
}

