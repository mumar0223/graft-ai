"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useSession, type SessionData } from "@/hooks/use-session";

interface FooterCtaButtonProps {
  initialSession?: SessionData | null;
}

export function FooterCtaButton({ initialSession }: FooterCtaButtonProps) {
  const { isAuthenticated } = useSession(initialSession);

  return (
    <div className="pt-2">
      <Link
        href={isAuthenticated ? "/dashboard" : "/signup"}
        className="group inline-flex h-12 items-center justify-center gap-1.5 rounded-full border border-[#FF2A5F] bg-[#FF2A5F] px-8 text-sm font-bold text-white shadow-[0_0_30px_rgba(255,42,95,0.5)] transition-all hover:bg-[#E11D48] hover:shadow-[0_0_40px_rgba(255,42,95,0.7)]"
      >
        <span>{isAuthenticated ? "Go to Cockpit" : "Get Started Now"}</span>
        <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </div>
  );
}

