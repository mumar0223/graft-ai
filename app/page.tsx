import { Flame } from "lucide-react";
import { LandingNavbar } from "@/components/navigation/landing-navbar";
import { AgentStudioShowcase } from "@/components/landing/showcase/agent-studio-showcase";
import { AlternatingShowcaseSection } from "@/components/landing/showcase/alternating-showcase-section";
import { HeroActionButtons } from "@/components/landing/hero-action-buttons";
import { LandingFooter } from "@/components/navigation/landing-footer";
import { getVerifiedSession } from "@/lib/auth/session";
import { toClientSession } from "@/lib/auth/client-user";
import { HauntedBackdrop } from "@/components/haunted/haunted-backdrop";

export default async function LandingPage() {
  // Client components get only the sanitized snapshot, never the session row.
  const session = toClientSession(await getVerifiedSession());

  return (
    <div className="relative min-h-screen bg-[#09060C] text-[#F8FAFC] selection:bg-[#FF2A5F]/30 selection:text-white overflow-x-hidden font-sans">
      {/* Dynamic Ambient Aura Background */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-crimson-aura opacity-90" />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/15 blur-[140px]" />
      {/* Kiroween haunted layer: decorative, click-through, behind all content */}
      <HauntedBackdrop variant="landing" />

      {/* 1. SMART SESSION-AWARE NAVBAR */}
      <LandingNavbar initialSession={session} />

      <main className="relative z-10 space-y-28 md:space-y-36 pb-20">
        {/* ========================================================= */}
        {/* 2. SECTION 1 — HERO & FLAGSHIP AGENT STUDIO SHOWCASE      */}
        {/* ========================================================= */}
        <section id="engine" className="pt-32 text-center">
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
              Autonomous agent swarms, 3D codebase topology, and scheduled
              Inngest nightly pipelines—bringing deprecated architectures back to
              life with zero regressions.
            </p>

            {/* Dynamic CTA Buttons with Zero URL # Hash */}
            <HeroActionButtons initialSession={session} />
          </div>

          {/* Flagship Hero Agent Studio Showcase (100% Native Desktop Scale) */}
          <div id="simulation" className="pt-10 px-4 sm:px-6 max-w-6xl mx-auto text-left">
            <AgentStudioShowcase />
          </div>
        </section>

        {/* ========================================================= */}
        {/* 3. SECTION 2 — 4 ALTERNATING CARDS CAPABILITY SHOWCASE     */}
        {/* ========================================================= */}
        <section className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 md:mb-24">
            <span className="font-mono text-xs uppercase tracking-wider text-[#FF2A5F] font-bold">
              Autonomous Systems Cockpit
            </span>
            <h2 className="mt-2 text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
              Built for Sandbox-Verified Modernization
            </h2>
            <p className="mt-3 text-base text-zinc-400 leading-relaxed">
              Real-time telemetry across Security Watch, 3D Architecture,
              Codemod Diffs, and Nightly Inngest Sweeps.
            </p>
          </div>

          {/* 4 Alternating Zig-Zag Capability Cards (No Tabs) */}
          <AlternatingShowcaseSection />
        </section>

        {/* ========================================================= */}
        {/* 4. UPGRADED CTA HERO CARD & COMPREHENSIVE MODERN FOOTER    */}
        {/* ========================================================= */}
        <LandingFooter initialSession={session} />
      </main>
    </div>
  );
}
