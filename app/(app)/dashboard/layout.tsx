import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardNavbar } from "@/components/dashboard/dashboard-navbar";
import { toClientSafeUser } from "@/lib/auth/client-user";
import { HauntedBackdrop } from "@/components/haunted/haunted-backdrop";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  // Never pass session.user to client components: it carries server-only fields.
  const clientUser = toClientSafeUser(session.user);

  let reposCount = 0;
  try {
    reposCount = await prisma.repository.count({
      where: { userId: session.user.id, scanEnabled: true },
    });
  } catch {
    // fallback
  }

  return (
    <div className="relative min-h-screen bg-background text-foreground selection:bg-crimson/30 selection:text-white flex overflow-hidden font-sans transition-colors duration-200">
      {/* Global Dynamic Ambient Radial Background across all Dashboard Pages */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-crimson-aura opacity-90 transition-all duration-500" />
      {/* Faint Kiroween haunting behind the cards (skipped on map, Agent Studio, and diff review) */}
      <HauntedBackdrop variant="dashboard" />

      <div className="relative z-10 flex flex-1 h-screen overflow-hidden">
        {/* Fixed 250px Left Sidebar with Frosted Glassmorphism */}
        <DashboardSidebar user={clientUser} />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">
          {/* Top Navbar with Frosted Glassmorphism */}
          <DashboardNavbar
            user={clientUser}
            connectedReposCount={reposCount}
          />

          {/* Main Stage Container (Each page view manages its own scroll or full-height canvas) */}
          <div className="flex-1 overflow-hidden flex flex-col min-h-0">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
