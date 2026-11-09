import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardNavbar } from "@/components/dashboard/dashboard-navbar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  let reposCount = 0;
  try {
    reposCount = await prisma.repository.count({
      where: { userId: session.user.id, scanEnabled: true },
    });
  } catch {
    // fallback
  }

  return (
    <div className="relative min-h-screen bg-[#09060C] text-[#F8FAFC] selection:bg-[#FF2A5F]/30 selection:text-white flex overflow-hidden font-sans">
      {/* Dynamic Ambient Background */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-crimson-aura opacity-80" />
      <div className="relative z-10 flex flex-1 h-screen overflow-hidden">
        {/* Fixed 250px Left Sidebar */}
        <DashboardSidebar user={session.user} />

        {/* Main Content Area with Mandatory Top Navbar */}
        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          <DashboardNavbar
            user={session.user}
            connectedReposCount={reposCount}
          />
          <div className="flex-1 overflow-hidden flex flex-col">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
