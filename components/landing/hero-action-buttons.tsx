"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useSession, type SessionData } from "@/hooks/use-session";

interface HeroActionButtonsProps {
  initialSession?: SessionData | null;
}

export function HeroActionButtons({ initialSession }: HeroActionButtonsProps) {
  const { isAuthenticated } = useSession(initialSession);

  const handleScrollToSimulation = () => {
    const el = document.getElementById("simulation");
    if (el) {
      const topOffset = el.getBoundingClientRect().top + window.scrollY - 90;
      window.scrollTo({
        top: topOffset,
        behavior: "smooth",
      });
    }
  };

  return (
    <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
      <Link
        href={isAuthenticated ? "/dashboard" : "/signup"}
        className="group inline-flex h-12 w-full sm:w-auto items-center justify-center gap-1.5 rounded-full bg-white px-8 text-sm font-bold text-black transition-all hover:bg-zinc-200 hover:shadow-[0_0_25px_rgba(255,255,255,0.35)]"
      >
        <span>{isAuthenticated ? "Open Cockpit" : "Resurrect Your Code"}</span>
        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
      <button
        type="button"
        onClick={handleScrollToSimulation}
        className="group cursor-pointer inline-flex h-12 w-full sm:w-auto items-center justify-center gap-1.5 rounded-full border border-[#261829] bg-[#130D16]/80 px-7 text-sm font-semibold text-zinc-300 transition-all hover:border-[#FF2A5F]/40 hover:text-white"
      >
        <span>Watch Live Simulation</span>
        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>
  );
}
