"use client";

import * as React from "react";
import Link from "next/link";
import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";

interface LandingNavbarProps {
  initialSession?: {
    isAuthenticated: boolean;
    user?: {
      name?: string | null;
      email?: string | null;
      avatarUrl?: string | null;
    } | null;
  };
}

export function LandingNavbar({ initialSession }: LandingNavbarProps) {
  const [session, setSession] = React.useState(
    initialSession || { isAuthenticated: false, user: null }
  );
  const [isScrolled, setIsScrolled] = React.useState(false);

  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  React.useEffect(() => {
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

  // Clean programmatic smooth scroll with zero URL # hash mutation
  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      const topOffset = element.getBoundingClientRect().top + window.scrollY - 90;
      window.scrollTo({
        top: topOffset,
        behavior: "smooth",
      });
    }
  };

  return (
    <nav
      className={cn(
        "fixed left-0 right-0 z-50 transition-all duration-300 ease-out flex justify-center",
        isScrolled
          ? "top-3 md:top-3.5 px-3 md:px-5"
          : "top-0 px-6 md:px-10 w-full"
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between transition-all duration-300 ease-out",
          // 1% smaller when scrolled (h-72px vs h-74px, max-w-[1265px] vs max-w-7xl 1280px)
          // Ultra-translucent frosted glass (bg-black/35 + backdrop-blur-2xl + thin border-white/10)
          isScrolled
            ? "h-[72px] w-full max-w-[1265px] rounded-full border border-white/[0.08] bg-[#09060C]/40 px-8 shadow-[0_12px_40px_rgba(0,0,0,0.5)] backdrop-blur-2xl backdrop-saturate-150"
            : "h-[74px] w-full max-w-7xl bg-transparent border-transparent shadow-none px-2"
        )}
      >
        {/* Left: Brand logo with glowing crimson pulse icon and name */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] shadow-[0_0_14px_rgba(255,42,95,0.45)] transition-transform group-hover:scale-105">
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF2A5F] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF2A5F]" />
            </span>
            <Flame className="h-4 w-4 fill-[#FF2A5F]" />
          </div>
          <div className="flex items-center gap-2 font-sans font-bold text-base tracking-tight text-white">
            <span>GRAFT</span>
            <span className="text-zinc-500 font-mono text-xs">//</span>
            <span className="text-[#FF2A5F] tracking-normal font-semibold">Revive</span>
          </div>
        </Link>

        {/* Center: Anchor buttons (NO URL # HASHES) */}
        <div className="hidden md:flex items-center gap-9 font-medium text-sm text-zinc-300">
          <button
            type="button"
            onClick={() => scrollToSection("engine")}
            className="cursor-pointer transition-colors hover:text-white hover:drop-shadow-[0_0_8px_rgba(255,42,95,0.6)]"
          >
            Engine
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("simulation")}
            className="cursor-pointer transition-colors hover:text-white hover:drop-shadow-[0_0_8px_rgba(255,42,95,0.6)]"
          >
            Live Simulation
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("pipeline")}
            className="cursor-pointer transition-colors hover:text-white hover:drop-shadow-[0_0_8px_rgba(255,42,95,0.6)]"
          >
            Nightly Pipeline
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("architecture")}
            className="cursor-pointer transition-colors hover:text-white hover:drop-shadow-[0_0_8px_rgba(255,42,95,0.6)]"
          >
            Architecture
          </button>
        </div>

        {/* Right: Session Check & Actions */}
        <div className="flex items-center gap-4 shrink-0">
          {session.isAuthenticated && session.user ? (
            <Link
              href="/dashboard"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border border-[#FF2A5F] bg-[#FF2A5F] font-bold text-sm text-white shadow-[0_0_20px_rgba(255,42,95,0.45)] transition-all hover:bg-[#E11D48] hover:shadow-[0_0_25px_rgba(255,42,95,0.7)]",
                isScrolled ? "px-5 py-2" : "px-6 py-2.5"
              )}
            >
              <span>Dashboard →</span>
            </Link>
          ) : (
            <div className="flex items-center gap-4">
              <Link
                href="/login"
                className="font-semibold text-sm text-zinc-300 transition-colors hover:text-white px-2 py-1.5"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className={cn(
                  "inline-flex items-center justify-center rounded-full bg-white font-bold text-sm text-black transition-all duration-200 hover:bg-zinc-200 hover:shadow-[0_0_18px_rgba(255,255,255,0.35)]",
                  isScrolled ? "px-5 py-2" : "px-6 py-2.5"
                )}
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
