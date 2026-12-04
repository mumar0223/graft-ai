"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flame, ArrowRight, LogOut, User as UserIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface FloatingNavbarProps {
  initialSession?: {
    isAuthenticated: boolean;
    user?: {
      name?: string | null;
      email?: string | null;
      avatarUrl?: string | null;
    } | null;
  };
}

export function FloatingNavbar({ initialSession }: FloatingNavbarProps) {
  const router = useRouter();
  const [session, setSession] = React.useState(initialSession || { isAuthenticated: false, user: null });
  const [loggingOut, setLoggingOut] = React.useState(false);

  React.useEffect(() => {
    // If not passed initially, fetch session client-side
    if (!initialSession) {
      fetch("/api/auth/session")
        .then((res) => res.json())
        .then((data) => {
          if (data && typeof data.isAuthenticated === "boolean") {
            setSession(data);
          }
        })
        .catch(() => {});
    }
  }, [initialSession]);

  const handleLogout = async () => {
    try {
      setLoggingOut(true);
      await fetch("/api/auth/logout", { method: "POST" });
      setSession({ isAuthenticated: false, user: null });
      router.push("/");
      router.refresh();
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <nav className="fixed top-5 left-0 right-0 z-50 flex justify-center px-4">
      <div className="flex h-14 w-full max-w-5xl items-center justify-between rounded-full border border-[#261829] bg-[#130D16]/85 px-6 shadow-[0_8px_32px_rgba(0,0,0,0.5)] backdrop-blur-xl transition-all duration-300">
        {/* Brand Logo (Monospace inspired by Image 3) */}
        <Link href="/" className="flex items-center gap-2.5 group">
          <div className="relative flex h-7 w-7 items-center justify-center rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] shadow-[0_0_14px_rgba(255,42,95,0.4)] transition-transform group-hover:scale-105">
              <Flame className="h-4 w-4 fill-[#FF2A5F] text-[#FF2A5F]" />
            </div>
          <span className="flex items-center gap-1.5 text-sm font-bold tracking-tight text-white">
              <span>GRAFT</span>
              <span className="text-[#FF2A5F] font-mono text-xs font-semibold">AI</span>
            </span>
          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
        </Link>

        {/* Center Navigation Links */}
        <div className="hidden md:flex items-center gap-7 text-xs font-medium text-zinc-300">
          <Link
            href="#resurrection"
            className="transition-colors hover:text-white hover:drop-shadow-[0_0_8px_rgba(255,42,95,0.6)]"
          >
            Resurrection
          </Link>
          <Link
            href="#ast-engine"
            className="transition-colors hover:text-white hover:drop-shadow-[0_0_8px_rgba(255,42,95,0.6)]"
          >
            AST Engine
          </Link>
          <Link
            href="#architecture"
            className="transition-colors hover:text-white hover:drop-shadow-[0_0_8px_rgba(255,42,95,0.6)]"
          >
            Architecture
          </Link>
          <Link
            href="#kiroween"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-2.5 py-0.5 text-[11px] text-[#FF2A5F]"
          >
            🎃 Kiroween 2026
          </Link>
        </div>

        {/* Right Auth Action Controls */}
        <div className="flex items-center gap-3">
          {session.isAuthenticated && session.user ? (
            <div className="flex items-center gap-2.5">
              <Link
                href="/dashboard"
                className="group inline-flex items-center gap-1.5 rounded-full border border-[#FF2A5F] bg-[#FF2A5F] px-4 py-1.5 text-xs font-bold text-white shadow-[0_0_18px_rgba(255,42,95,0.4)] transition-all hover:bg-[#E11D48] hover:shadow-[0_0_24px_rgba(255,42,95,0.6)]"
              >
                <span>Dashboard</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                title="Sign out"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#261829] bg-[#09060C] text-zinc-400 hover:border-[#FF2A5F]/40 hover:text-[#FF2A5F] transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                href="/login"
                className="text-xs font-semibold text-zinc-300 transition-colors hover:text-white px-2 py-1"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black transition-all duration-200 hover:bg-zinc-200 hover:shadow-[0_0_15px_rgba(255,255,255,0.3)]"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
