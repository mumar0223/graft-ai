import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { NotificationsView } from "@/components/dashboard/notifications-view";

export default async function NotificationsPage() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const notifications = await prisma.notification.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const formatted = notifications.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type as any,
    details: n.details,
    read: n.read,
    actionUrl: n.actionUrl,
    actionLabel: n.actionLabel,
    createdAt: n.createdAt.toISOString(),
  }));

  return <NotificationsView initialNotifications={formatted} />;
}

