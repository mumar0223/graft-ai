import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { SettingsMainView } from "@/components/dashboard/settings-main-view";
import { toClientSafeUser } from "@/lib/auth/client-user";

const DEFAULT_SETTINGS = {
  isolatedContainer: true,
  autoOpenPRs: false,
  strictInvariants: true,
};

export default async function SettingsPage() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { settings: true },
  });

  const userSettings = (user?.settings as Record<string, any>) || {};
  const initialSettings = {
    ...DEFAULT_SETTINGS,
    ...userSettings,
    strictInvariants:
      userSettings.strictInvariants ?? userSettings.strictTypeScript ?? DEFAULT_SETTINGS.strictInvariants,
  };

  return <SettingsMainView user={toClientSafeUser(session.user)} initialSettings={initialSettings} />;
}
