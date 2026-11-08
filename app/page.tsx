import Link from "next/link";
import { ArrowRight, Flame, Sparkles } from "lucide-react";
import { LandingNavbar } from "@/components/navigation/landing-navbar";
import { DualWindowShowcase } from "@/components/landing/dual-window-showcase";
import { CapabilityCards } from "@/components/landing/capability-cards";
import { ModernizationSlider } from "@/components/landing/modernization-slider";
import { getVerifiedSession } from "@/lib/auth/session";

export default async function LandingPage() {
  const session = await getVerifiedSession();

  return (
    <div className="relative min-h-screen bg-[#09060C] text-[#F8FAFC] selection:bg-[#FF2A5F]/30 selection:text-white overflow-x-hidden font-sans">
      {/* Dynamic Ambient Aura Background */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-crimson-aura opacity-90" />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/15 blur-[140px]" />

      {/* 1. SMART SESSION-AWARE NAVBAR */}
      <LandingNavbar initialSession={session} />

      <main className="relative z-10 space-y-28 pb-20">
        {/* ========================================================= */}
        {/* 2. SECTION 1 — HERO & CURSOR/GEMINI-STYLE APP WINDOW */}
        {/* ========================================================= */}
        <section id="engine" className="pt-32 md:pt-40 text-center">
          <div className="mx-auto max-w-5xl px-6">
            {/* Hackathon Badge */}
            <div className="inline-flex items-center gap-2 rounded-full border border-[#FF2A5F]/40 bg-[#FF2A5F]/10 px-4 py-1.5 text-xs font-semibold text-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.25)] mb-8">
              <Flame className="h-3.5 w-3.5 fill-[#FF2A5F]" />
              <span>Kiroween 2026 Resurrection Hackathon</span>
            </div>

            {/* Headline with gradient crimson typography */}
            <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.08]">
              Autonomous Nightly{" "}
              <span className="bg-gradient-to-r from-[#FF2A5F] via-[#F43F5E] to-[#E11D48] bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(255,42,95,0.4)]">
                Codebase Resurrection.
              </span>
            </h1>

            <p className="mt-6 max-w-2xl mx-auto text-base sm:text-lg text-zinc-400 leading-relaxed font-sans">
              AST deprecation detection, deterministic codemods, and scheduled Inngest nightly cron fan-outs—bringing dead tech back to life without regressions.
            </p>

            {/* CTA Buttons */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href={session.isAuthenticated ? "/dashboard" : "/signup"}
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white px-8 text-sm font-bold text-black transition-all hover:bg-zinc-200 hover:shadow-[0_0_25px_rgba(255,255,255,0.35)]"
              >
                <span>{session.isAuthenticated ? "Open Cockpit →" : "Resurrect Your Code"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="#simulation"
                className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-[#261829] bg-[#130D16]/80 px-7 text-sm font-semibold text-zinc-300 transition-all hover:border-[#FF2A5F]/40 hover:text-white"
              >
                <span>Watch Live Simulation</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            {/* Dual-Window Animated Showcase (Cursor/Gemini Style) */}
            <div id="simulation" className="pt-4">
              <DualWindowShowcase />
            </div>
          </div>
        </section>

        {/* ========================================================= */}
        {/* 3. SECTION 2 — INTERACTIVE 3-CARD CAPABILITY SHOWCASE */}
        {/* ========================================================= */}
        <section id="pipeline" className="mx-auto max-w-5xl px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="font-mono text-xs uppercase tracking-wider text-[#FF2A5F]">
              Autonomous Engine
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Built for Zero-Regression Modernization
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Three synchronized systems running continuously to keep your monorepos alive.
            </p>
          </div>

          <CapabilityCards />
        </section>

        {/* ========================================================= */}
        {/* 4. SECTION 3 — LIVE BEFORE/AFTER MODERNIZATION SLIDER */}
        {/* ========================================================= */}
        <section id="architecture" className="mx-auto max-w-5xl px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="font-mono text-xs uppercase tracking-wider text-[#FF2A5F]">
              Deterministic AST Transforms
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Live Before &amp; After Codemods
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              Inspect how legacy broken syntax is refactored into modern, type-safe code in real time.
            </p>
          </div>

          <ModernizationSlider />
        </section>

        {/* ========================================================= */}
        {/* 5. SECTION 4 — MINIMALIST CTA FOOTER */}
        {/* ========================================================= */}
        <section className="mx-auto max-w-5xl px-6">
          <div className="relative rounded-3xl border border-[#FF2A5F]/40 bg-gradient-to-b from-[#130D16] to-[#09060C] p-10 sm:p-14 text-center shadow-[0_0_60px_rgba(255,42,95,0.25)] overflow-hidden">
            {/* Glow Aura Accent */}
            <div className="pointer-events-none absolute -top-24 left-1/2 h-[220px] w-[500px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/20 blur-3xl" />

            <div className="relative z-10 max-w-2xl mx-auto space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-3.5 py-1 text-xs font-semibold text-[#FF2A5F]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Ready for Kiroween 2026</span>
              </div>

              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
                Stop wrestling tech debt. Let Graft revive your codebase tonight.
              </h2>

              <p className="text-sm text-zinc-400">
                Dual-layer session caching, Inngest nightly cron fan-out, and deterministic AST codemods.
              </p>

              {/* Single Primary Button */}
              <div className="pt-2">
                <Link
                  href={session.isAuthenticated ? "/dashboard" : "/signup"}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[#FF2A5F] bg-[#FF2A5F] px-8 text-sm font-bold text-white shadow-[0_0_30px_rgba(255,42,95,0.5)] transition-all hover:bg-[#E11D48] hover:shadow-[0_0_40px_rgba(255,42,95,0.7)]"
                >
                  <span>{session.isAuthenticated ? "Go to Cockpit →" : "Get Started Now →"}</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Simple Bottom Credit */}
          <div className="mt-12 text-center text-xs font-mono text-zinc-600">
            GRAFT // Revive • Next.js 16 • Tailwind v4 • Prisma 7 • Inngest • Kiroween 2026
          </div>
        </section>
      </main>
    </div>
  );
}
