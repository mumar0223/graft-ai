"use client";

import * as React from "react";
import Link from "next/link";
import {
  Flame,
  ChevronRight,
  Terminal,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Cpu,
  Layers,
  ExternalLink,
  UserCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession, type SessionData } from "@/hooks/use-session";

interface LandingFooterProps {
  initialSession?: SessionData | null;
}

export function LandingFooter({ initialSession }: LandingFooterProps) {
  const { isAuthenticated } = useSession(initialSession);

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
    <footer className="relative mt-24">
      {/* ========================================================= */}
      {/* 1. UPGRADED HIGH-CONVERSION CTA CARD                      */}
      {/* ========================================================= */}
      <div className="mx-auto max-w-5xl px-6 relative z-10">
        <div className="relative overflow-hidden rounded-3xl border border-[#FF2A5F]/40 bg-gradient-to-b from-[#1A0E1D] via-[#110816] to-[#0A050E] p-10 sm:p-14 text-center shadow-[0_0_60px_rgba(255,42,95,0.28)]">
          {/* Ambient Background Flares */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,42,95,0.28),transparent_65%)]" />
          <div className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-[#FF2A5F]/15 blur-3xl" />
          <div className="pointer-events-none absolute -top-20 -left-20 h-64 w-64 rounded-full bg-[#8A1834]/20 blur-3xl" />

          {/* Subtle Grid Accent Pattern */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage:
                "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />

          <div className="relative z-10 mx-auto max-w-3xl space-y-6">
            {/* Top Pill Badge */}
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FF2A5F]/40 bg-[#FF2A5F]/10 px-4 py-1.5 text-xs font-mono font-semibold text-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.2)]">
              <Flame className="h-3.5 w-3.5 fill-[#FF2A5F]" />
              <span>Zero Manual Refactoring • Autonomous Agent Swarms</span>
            </div>

            {/* Headline */}
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-tight">
              Stop wrestling tech debt.
              <br />
              <span className="bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
                Let Graft AI modernize your codebase tonight.
              </span>
            </h2>

            {/* Subtitle */}
            <p className="text-sm sm:text-base text-zinc-300 max-w-2xl mx-auto leading-relaxed font-sans">
              Autonomous agent swarms, 3D dependency maps, AST code scanning, and deterministic
              codemods verified in isolated cloud sandboxes before any pull request is opened.
            </p>

            {/* Trust / Guarantee Badges */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>Real AST Code Scanning</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3.5 py-1 text-xs font-medium text-sky-300">
                <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
                <span>Isolated E2B Micro-VM Gate</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/30 bg-purple-500/10 px-3.5 py-1 text-xs font-medium text-purple-300">
                <Cpu className="h-3.5 w-3.5 text-purple-400" />
                <span>Verified File = Pushed File</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-3.5 py-1 text-xs font-medium text-[#FF8FAB]">
                <UserCheck className="h-3.5 w-3.5 text-[#FF2A5F]" />
                <span>Human Approval by Default</span>
              </div>
            </div>

            {/* Action CTA Buttons */}
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href={isAuthenticated ? "/dashboard" : "/signup"}
                className="group inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-[#FF2A5F] bg-[#FF2A5F] px-8 text-sm font-bold text-white shadow-[0_0_30px_rgba(255,42,95,0.5)] transition-all hover:bg-[#E11D48] hover:shadow-[0_0_40px_rgba(255,42,95,0.7)]"
              >
                <span>{isAuthenticated ? "Open Graft Cockpit" : "Resurrect Monorepo Free"}</span>
                <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <button
                type="button"
                onClick={() => scrollToSection("architecture")}
                className="group cursor-pointer inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-[#2E1834] bg-[#140A18]/80 px-7 text-sm font-semibold text-zinc-300 transition-all hover:border-[#FF2A5F]/40 hover:text-white"
              >
                <span>Explore 3D Architecture</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 text-[#FF2A5F]" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 2. THE MODERN DARK FOOTER                                 */}
      {/* ========================================================= */}
      {/* Frosted footer: see-through at the top (ghosts drift through, blurred), solid at the bottom */}
      <div className="relative mt-20 border-t border-[#FF2A5F]/15 bg-gradient-to-b from-[#07040A]/30 via-[#07040A]/75 to-[#07040A] backdrop-blur-xl">
        {/* Subtle Ambient Crimson Pulse */}
        <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-px w-3/4 max-w-4xl bg-gradient-to-r from-transparent via-[#FF2A5F]/50 to-transparent" />

        <div className="mx-auto max-w-6xl px-6 pt-16 pb-12">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-10">
            {/* Column 1 & 2: Brand & Mission */}
            <div className="md:col-span-2 space-y-4">
              <Link href="/" className="inline-flex items-center gap-3 group">
                <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] shadow-[0_0_14px_rgba(255,42,95,0.45)]">
                  <Flame className="h-4 w-4 fill-[#FF2A5F]" />
                </div>
                <div className="flex items-center gap-1.5 font-sans font-bold text-base tracking-tight text-white">
                  <span>GRAFT</span>
                  <span className="text-[#FF2A5F] font-mono text-xs font-semibold">AI</span>
                </div>
              </Link>

              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed font-sans max-w-sm">
                Autonomous codebase modernization and security resurrection engine. Deterministic AST codemods,
                3D codebase topology, and Agent Studio multi-agent pipelines.
              </p>

              {/* Real-time System Status Badge */}
              <div className="pt-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300 font-mono">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span>All 5 Pipeline Stages Armed &amp; Active</span>
                </div>
              </div>
            </div>

            {/* Column 3: Capabilities (Smooth Scroll to Showcases) */}
            <div className="space-y-3">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                Capabilities
              </div>
              <ul className="space-y-2 text-xs text-zinc-400 font-sans">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("simulation")}
                    className="cursor-pointer transition-colors hover:text-[#FF2A5F]"
                  >
                    Agent Studio Swarm
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("architecture")}
                    className="cursor-pointer transition-colors hover:text-[#FF2A5F]"
                  >
                    3D Codebase Map
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("security")}
                    className="cursor-pointer transition-colors hover:text-[#FF2A5F]"
                  >
                    Security Watch &amp; CVE
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("codemods")}
                    className="cursor-pointer transition-colors hover:text-[#FF2A5F]"
                  >
                    Migration Studio Diff
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection("pipeline")}
                    className="cursor-pointer transition-colors hover:text-[#FF2A5F]"
                  >
                    Nightly Inngest Sweeps
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 4: Platform */}
            <div className="space-y-3">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                Platform
              </div>
              <ul className="space-y-2 text-xs text-zinc-400 font-sans">
                <li>
                  <Link href="/dashboard" className="transition-colors hover:text-[#FF2A5F]">
                    Live Cockpit
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard/connect" className="transition-colors hover:text-[#FF2A5F]">
                    Connect Monorepos
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard/codebase-map" className="transition-colors hover:text-[#FF2A5F]">
                    Interactive 3D Engine
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard/vulnerabilities" className="transition-colors hover:text-[#FF2A5F]">
                    CVE Sentinel
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard/automations" className="transition-colors hover:text-[#FF2A5F]">
                    Durable Schedules
                  </Link>
                </li>
              </ul>
            </div>

            {/* Column 5: Ecosystem & Stack */}
            <div className="space-y-3">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                Stack &amp; Verified
              </div>
              <ul className="space-y-2 text-xs text-zinc-400 font-sans">
                <li className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF2A5F]" />
                  <span>Next.js 16 App Router</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF2A5F]" />
                  <span>React 19 Server Components</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>Google Vertex AI Grounded</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                  <span>Inngest Durable Workflows</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-purple-400" />
                  <span>E2B Cloud Micro-VMs</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Sub-Footer / Copyright */}
          <div className="mt-14 pt-8 border-t border-[#1C1020] flex flex-col sm:flex-row items-center justify-between text-xs text-zinc-500 gap-4 font-sans">
            <div className="flex items-center gap-2">
              <span>&copy; {new Date().getFullYear()} Graft AI.</span>
              <span>All rights reserved.</span>
              <span className="hidden sm:inline text-zinc-600">&bull;</span>
              <span className="hidden sm:inline text-[#FF2A5F]">
                Kiroween 2026 Resurrection Hackathon
              </span>
            </div>

            <div className="flex items-center gap-5 text-zinc-400">
              <Link
                href="/dashboard"
                className="hover:text-white transition-colors"
              >
                Cockpit
              </Link>
              <Link
                href="/login"
                className="hover:text-white transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="hover:text-white transition-colors"
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
