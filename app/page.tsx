import { Flame, Terminal } from "lucide-react";
import { LandingNavbar } from "@/components/navigation/landing-navbar";
import { AgentStudioShowcase } from "@/components/landing/showcase/agent-studio-showcase";
import { AlternatingShowcaseSection } from "@/components/landing/showcase/alternating-showcase-section";
import { ModernizationSlider } from "@/components/landing/modernization-slider";
import { HeroActionButtons } from "@/components/landing/hero-action-buttons";
import { FooterCtaButton } from "@/components/landing/footer-cta-button";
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

      <main className="relative z-10 space-y-28 md:space-y-36 pb-20">
        {/* ========================================================= */}
        {/* 2. SECTION 1 — HERO & FLAGSHIP AGENT STUDIO SHOWCASE      */}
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

            {/* Dynamic CTA Buttons with Zero URL # Hash */}
            <HeroActionButtons initialSession={session} />
          </div>

          {/* Flagship Hero Agent Studio Showcase (100% Native Desktop Scale) */}
          <div id="simulation" className="pt-10 px-4 sm:px-6 max-w-6xl mx-auto">
            <AgentStudioShowcase />
          </div>
        </section>

        {/* ========================================================= */}
        {/* 3. SECTION 2 — 4 ALTERNATING CARDS CAPABILITY SHOWCASE     */}
        {/* ========================================================= */}
        <section id="pipeline" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 md:mb-24">
            <span className="font-mono text-xs uppercase tracking-wider text-[#FF2A5F] font-bold">
              Autonomous Systems Cockpit
            </span>
            <h2 className="mt-2 text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
              Built for Zero-Regression Modernization
            </h2>
            <p className="mt-3 text-base text-zinc-400 leading-relaxed">
              Real-time telemetry across Security Watch, 3D Architecture, Codemod Diffs, and Nightly Inngest Sweeps.
            </p>
          </div>

          {/* 4 Alternating Zig-Zag Capability Cards (No Tabs) */}
          <AlternatingShowcaseSection />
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
              Watch legacy syntax transform cleanly into modern, verified patterns.
            </p>
          </div>

          <ModernizationSlider />
        </section>

        {/* ========================================================= */}
        {/* 5. SECTION 4 — MINIMALIST CTA FOOTER */}
        {/* ========================================================= */}
        <section className="mx-auto max-w-5xl px-6">
          <div className="relative overflow-hidden rounded-3xl border border-[#FF2A5F]/40 bg-gradient-to-b from-[#18101E] to-[#0E0812] p-12 text-center shadow-[0_0_50px_rgba(255,42,95,0.25)]">
            {/* Ambient Radial Flare */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,42,95,0.22),transparent_70%)]" />

            <div className="relative z-10 mx-auto max-w-2xl space-y-6">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-3 py-1 text-xs font-medium text-[#FF2A5F]">
                <Terminal className="h-3 w-3" />
                <span>Zero Manual Refactoring</span>
              </div>

              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
                Stop wrestling tech debt. Let Graft revive your codebase tonight.
              </h2>

              <p className="text-sm text-zinc-400">
                Dual-layer session caching, Inngest nightly cron fan-out, and deterministic AST codemods.
              </p>

              {/* Dynamic Single Primary Button */}
              <FooterCtaButton initialSession={session} />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
