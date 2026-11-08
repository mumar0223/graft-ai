"use client";

import * as React from "react";
import { useSession, signIn, signOut } from "@/lib/auth-client";
import { LogOut, ShieldCheck, User } from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";

export function SessionPill({ className }: { className?: string }) {
  const { data: session, isPending } = useSession();
  const [loading, setLoading] = React.useState(false);

  const handleSignIn = async () => {
    try {
      setLoading(true);
      await signIn.social({
        provider: "github",
        callbackURL: "/",
      });
    } catch (err) {
      console.error("Sign-in failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      setLoading(true);
      await signOut();
    } catch (err) {
      console.error("Sign-out failed:", err);
    } finally {
      setLoading(false);
    }
  };

  if (isPending) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <StatusBadge variant="idle" pulse label="AUTH CHECKING..." />
      </div>
    );
  }

  if (session?.user) {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-3 rounded-full border border-[#261829] bg-[#130D16]/90 px-3.5 py-1.5 backdrop-blur-xl shadow-lg",
          className
        )}
      >
        <div className="flex items-center gap-2">
          {session.user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={session.user.image}
              alt={session.user.name || "User"}
              className="h-6 w-6 rounded-full border border-[#FF2A5F]/40"
            />
          ) : (
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FF2A5F]/20 text-[#FF2A5F]">
              <User className="h-3.5 w-3.5" />
            </div>
          )}
          <span className="text-xs font-medium text-zinc-200">
            {session.user.name || session.user.email}
          </span>
        </div>

        <StatusBadge variant="connected" label="NEON AUTH" />

        <button
          onClick={handleSignOut}
          disabled={loading}
          title="Sign out"
          className="flex h-6 w-6 items-center justify-center rounded-full text-zinc-400 hover:bg-[#FF2A5F]/20 hover:text-[#FF2A5F] transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <StatusBadge variant="monitoring" label="SESSION CACHED" />
      <button
        onClick={handleSignIn}
        disabled={loading}
        className="group relative inline-flex items-center gap-2 rounded-full border border-[#FF2A5F]/40 bg-[#FF2A5F]/10 px-4 py-1.5 text-xs font-semibold text-white transition-all duration-300 hover:border-[#FF2A5F] hover:bg-[#FF2A5F] hover:shadow-[0_0_18px_rgba(255,42,95,0.4)] disabled:opacity-50"
      >
        <svg
          className="h-3.5 w-3.5 fill-current transition-transform group-hover:scale-110"
          viewBox="0 0 24 24"
        >
          <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
        </svg>
        <span>{loading ? "Connecting..." : "Sign in with GitHub"}</span>
      </button>
    </div>
  );
}
