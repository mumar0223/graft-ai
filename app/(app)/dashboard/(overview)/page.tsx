import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { getDashboardCockpitData } from "@/lib/dashboard/cockpit-data";
import { DashboardCockpit } from "@/components/dashboard/dashboard-cockpit";
import { toClientSafeUser } from "@/lib/auth/client-user";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const initialData = await getDashboardCockpitData(session.user.id);

  return (
    <DashboardCockpit
      user={toClientSafeUser(session.user)}
      initialData={initialData}
    />
  );
}
