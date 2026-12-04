import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { HauntedBackdrop } from "@/components/haunted/haunted-backdrop";
import { AuthHaunt } from "@/components/haunted/auth-haunt";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getVerifiedSession();
  if (session.isAuthenticated) {
    redirect("/dashboard");
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center bg-[#09060C] text-[#F8FAFC] px-4 selection:bg-[#FF2A5F]/30 selection:text-white">
      {/* Dynamic Ambient Aura */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-crimson-aura opacity-90" />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/15 blur-[140px]" />

      <HauntedBackdrop variant="auth" />
      <div className="relative z-10 w-full max-w-md py-12">
        {/* Entrance scare and the wrong-password BOO */}
        <AuthHaunt />
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}
