import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated) {
    redirect("/login");
  }

  return (
    <div className="relative min-h-screen bg-[#09060C] text-[#F8FAFC] selection:bg-[#FF2A5F]/30 selection:text-white flex overflow-hidden">
      {/* Dynamic Ambient Background */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-crimson-aura opacity-80" />
      <div className="relative z-10 flex flex-1 h-screen overflow-hidden">
        {children}
      </div>
    </div>
  );
}
