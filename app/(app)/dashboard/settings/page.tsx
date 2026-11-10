import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { SettingsMainView } from "@/components/dashboard/settings-main-view";

const DEFAULT_SETTINGS = {
  themeMode: "dark",
  colorAccent: "crimson",
  isolatedContainer: true,
  autoOpenPRs: false,
  strictTypeScript: true,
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
    themeMode: "dark" as const,
    colorAccent: "crimson" as const,
  };

  return <SettingsMainView user={session.user} initialSettings={initialSettings} />;
}
