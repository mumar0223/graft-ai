import Link from "next/link";
import { ArrowRight, Code2, Zap, ShieldCheck, Terminal, GitPullRequest, Sparkles, Check, CheckCircle2, AlertTriangle, Layers, Clock, Flame } from "lucide-react";
import { FloatingNavbar } from "@/components/navigation/floating-navbar";
import { getVerifiedSession } from "@/lib/auth/session";

export default async function LandingPage() {
  const session = await getVerifiedSession();

  return (
    <div className="relative min-h-screen bg-[#09060C] text-[#F8FAFC] selection:bg-[#FF2A5F]/30 selection:text-white overflow-x-hidden">
      {/* Dynamic Ambient Aura Background */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-crimson-aura opacity-90" />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/12 blur-[140px]" />

      {/* Floating Pill Navbar (Image 3) */}
      <FloatingNavbar initialSession={session} />

      {/* ========================================================= */}
      {/* SECTION 1: HERO SECTION (Cursor Image 1 Style) */}
      {/* ========================================================= */}
      <section className="relative z-10 pt-32 pb-20 md:pt-40 md:pb-28">
        <div className="mx-auto max-w-5xl px-6 text-center">
          {/* Hackathon Badge */}
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-4 py-1.5 text-xs font-semibold text-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.2)] mb-8">
            <Flame className="h-3.5 w-3.5 fill-[#FF2A5F]" />
            <span>Kiroween 2026 Resurrection Hackathon</span>
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white max-w-4xl mx-auto leading-[1.1]">
            Graft is your coding agent for{" "}
            <span className="text-[#FF2A5F] drop-shadow-[0_0_25px_rgba(255,42,95,0.45)]">
              modernizing ambitious software.
            </span>
          </h1>

          <p className="mt-6 max-w-2xl mx-auto text-base sm:text-lg text-zinc-400 leading-relaxed">
            Autonomous AST deprecation detection, deterministic codemods, and nightly Inngest cron fan-outs—bringing dead tech back to life without regressions.
          </p>

          {/* CTA Buttons */}
          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href={session.isAuthenticated ? "/dashboard" : "/signup"}
              className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-white px-8 text-sm font-bold text-black transition-all hover:bg-zinc-200 hover:shadow-[0_0_25px_rgba(255,255,255,0.35)]"
            >
              <span>{session.isAuthenticated ? "Open Dashboard" : "Resurrect Your Code"}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="#ast-engine"
              className="inline-flex h-12 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-[#261829] bg-[#130D16]/80 px-7 text-sm font-semibold text-zinc-300 transition-all hover:border-[#FF2A5F]/40 hover:text-white"
            >
              <span>Explore Engine</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Desktop App Mockup (Cursor Desktop Window from Image 1) */}
          <div className="mt-16 rounded-2xl border border-[#261829] bg-[#130D16]/90 p-2 shadow-[0_20px_70px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
            <div className="rounded-xl border border-white/5 bg-[#09060C] overflow-hidden text-left">
              {/* Window Titlebar */}
              <div className="flex h-10 items-center justify-between border-b border-[#261829] bg-[#130D16] px-4">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-red-500/80" />
                  <div className="h-3 w-3 rounded-full bg-yellow-500/80" />
                  <div className="h-3 w-3 rounded-full bg-green-500/80" />
                  <span className="ml-3 font-mono text-xs text-zinc-400">Graft Desktop • Modernization Cockpit</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-[#10B981]/15 px-2 py-0.5 text-[10px] font-mono text-[#10B981] border border-[#10B981]/30">
                    AST SYNCED
                  </span>
                  <span className="rounded bg-[#FF2A5F]/15 px-2 py-0.5 text-[10px] font-mono text-[#FF2A5F] border border-[#FF2A5F]/30">
                    PRISMA 7 READY
                  </span>
                </div>
              </div>

              {/* Window Inner Grid */}
              <div className="grid grid-cols-1 md:grid-cols-12 min-h-[380px]">
                {/* Left Pane: Ready for Review / Task List */}
                <div className="md:col-span-4 border-r border-[#261829] p-4 bg-[#0E0A12]/50 space-y-4">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                    <span>Ready for Review (3)</span>
                    <span className="text-[#10B981]">All Passing</span>
                  </div>

                  <div className="space-y-2.5">
                    <div className="rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/10 p-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-white">
                        <span>Plan Mission Control</span>
                        <span className="text-[10px] text-[#FF2A5F] font-mono">active</span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Transforming Pages router to App Router Server Components...
                      </p>
                    </div>

                    <div className="rounded-lg border border-[#261829] bg-[#130D16]/60 p-3 text-xs">
                      <div className="flex items-center justify-between font-medium text-zinc-300">
                        <span>Prisma 7 Config Split</span>
                        <span className="text-[10px] text-[#10B981] font-mono">merged</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Moved datasource URL to prisma.config.ts
                      </p>
                    </div>

                    <div className="rounded-lg border border-[#261829] bg-[#130D16]/60 p-3 text-xs">
                      <div className="flex items-center justify-between font-medium text-zinc-300">
                        <span>React 19 Hook Cleanup</span>
                        <span className="text-[10px] text-[#38BDF8] font-mono">verified</span>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Optimized useCallback for React Compiler
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right Pane: Code Diff & AST Plan Preview */}
                <div className="md:col-span-8 p-5 space-y-4 bg-[#09060C]">
                  <div className="flex items-center justify-between border-b border-[#261829] pb-3">
                    <div>
                      <h4 className="text-sm font-semibold text-white">Mission Control Interface</h4>
                      <p className="text-xs text-zinc-400 mt-0.5">Automated patch proposed for app/page.tsx</p>
                    </div>
                    <span className="rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1 text-xs font-mono text-[#10B981]">
                      Typecheck: Clean
                    </span>
                  </div>

                  {/* Diff Block */}
                  <div className="rounded-lg border border-[#261829] bg-[#130D16] p-4 font-mono text-xs space-y-1.5 overflow-x-auto">
                    <div className="text-zinc-500">// AST Deprecation Patch #2918</div>
                    <div className="text-red-400 bg-red-950/30 px-2 py-0.5 rounded -mx-2">
                      - export async function getInitialProps(ctx) {"{"} ... {"}"}
                    </div>
                    <div className="text-emerald-400 bg-emerald-950/30 px-2 py-0.5 rounded -mx-2">
                      + export default async function ModernPage() {"{"} const data = await fetchData(); ... {"}"}
                    </div>
                    <div className="text-zinc-400 pt-2">// Inngest nightly cron fan-out verified 0 regressions</div>
                  </div>

                  {/* Prompt input simulation */}
                  <div className="rounded-lg border border-[#261829] bg-[#130D16]/80 p-3 flex items-center justify-between text-xs text-zinc-400">
                    <span className="font-mono">Inngest Cron: 0 0 * * * • Dual-layer session cached</span>
                    <span className="text-[#FF2A5F] font-semibold">Autonomous</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* SECTION 2: AGENTIC WORKFLOW (Cursor Image 2 Style) */}
      {/* ========================================================= */}
      <section id="ast-engine" className="relative z-10 py-24 border-t border-[#261829] bg-[#0E0913]/60">
        <div className="mx-auto max-w-5xl px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Headline & Value Prop */}
            <div className="lg:col-span-5 space-y-6">
              <span className="font-mono text-xs uppercase tracking-wider text-[#FF2A5F]">
                Autonomous Modernization
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
                Agents turn dead code into verified pull requests.
              </h2>
              <p className="text-base text-zinc-400 leading-relaxed">
                Accelerate engineering velocity by handing off repetitive refactoring, breaking API migrations, and dependency updates to Graft while you focus on shipping products.
              </p>
              <div className="pt-2">
                <Link
                  href={session.isAuthenticated ? "/dashboard" : "/signup"}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#FF2A5F] hover:text-[#E11D48] transition-colors"
                >
                  <span>Learn about agentic modernization</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Right Column: Interactive Mission Control Card (Image 2 style) */}
            <div className="lg:col-span-7 rounded-2xl border border-[#261829] bg-[#130D16] p-6 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-[#261829] pb-4 mb-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF2A5F]/15 text-[#FF2A5F]">
                    <Terminal className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Modernization Mission Control</h3>
                    <p className="text-xs text-zinc-400">Step-by-step verified execution</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#10B981]/15 px-3 py-1 text-xs font-mono text-[#10B981] border border-[#10B981]/30">
                  Ready
                </span>
              </div>

              {/* Task Checklist Items */}
              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-lg border border-[#261829] bg-[#09060C] p-3.5">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#10B981]/20 text-[#10B981]">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </div>
                  <div className="flex-1">
                    <div className="text-xs font-semibold text-white">Ingest repository & parse AST nodes</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">Scanned 1,420 files with Babel and TypeScript compiler APIs</div>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-lg border border-[#261829] bg-[#09060C] p-3.5">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#10B981]/20 text-[#10B981]">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </div>
                  <div className="flex-1">
                    <div className="text-xs font-semibold text-white">Prisma 7 Config & Database Adapter Isolation</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">Auto-configured @prisma/adapter-pg connection pooler</div>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/5 p-3.5">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FF2A5F]/20 text-[#FF2A5F] animate-pulse">
                    <Sparkles className="h-3 w-3" />
                  </div>
                  <div className="flex-1">
                    <div className="text-xs font-semibold text-white">Dual-Layer Fast Session Verification</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">In-memory LRU cache + Neon PostgreSQL validation active</div>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#261829] flex items-center justify-between text-xs text-zinc-500 font-mono">
                <span>Inngest Trigger: ast/scan.trigger</span>
                <span>Zero Syntax Regressions</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* SECTION 3: ARCHITECTURE FEATURE GRID */}
      {/* ========================================================= */}
      <section id="architecture" className="relative z-10 py-24 border-t border-[#261829]">
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="font-mono text-xs uppercase tracking-wider text-[#FF2A5F]">
              Under The Hood
            </span>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Built for High-Velocity Modernization
            </h2>
            <p className="mt-3 text-sm text-zinc-400">
              Deterministic transforms, distributed Inngest workflows, and fast dual-layer session verification.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1 */}
            <div className="rounded-2xl border border-[#261829] bg-[#130D16] p-6 shadow-xl backdrop-blur-xl transition-all duration-300 hover:border-[#FF2A5F]/40 hover:shadow-[0_0_20px_rgba(244,63,94,0.15)] flex flex-col justify-between">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] mb-5">
                  <Code2 className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-white">Deterministic AST Transforms</h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                  Zero regex search-and-replace. AST compiler visitors guarantee code is rewritten safely without breaking variable scopes or exports.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#261829] text-[11px] font-mono text-[#38BDF8]">
                Babel • TypeScript AST
              </div>
            </div>

            {/* Card 2 */}
            <div className="rounded-2xl border border-[#261829] bg-[#130D16] p-6 shadow-xl backdrop-blur-xl transition-all duration-300 hover:border-[#FF2A5F]/40 hover:shadow-[0_0_20px_rgba(244,63,94,0.15)] flex flex-col justify-between">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8] mb-5">
                  <Zap className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-white">Nightly Inngest Fan-Out</h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                  Scheduled 00:00 UTC cron jobs trigger parallel batch workers across 500+ repositories, reporting health scores directly to Neon PostgreSQL.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#261829] text-[11px] font-mono text-[#10B981]">
                Inngest • Durable Workflows
              </div>
            </div>

            {/* Card 3 */}
            <div className="rounded-2xl border border-[#261829] bg-[#130D16] p-6 shadow-xl backdrop-blur-xl transition-all duration-300 hover:border-[#FF2A5F]/40 hover:shadow-[0_0_20px_rgba(244,63,94,0.15)] flex flex-col justify-between">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981] mb-5">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-white">Dual-Layer Verified Sessions</h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                  Sub-millisecond in-memory cache cross-validated with Neon PostgreSQL session tables. Complete relational isolation tied to your user account.
                </p>
              </div>
              <div className="mt-6 pt-4 border-t border-[#261829] text-[11px] font-mono text-[#FF2A5F]">
                Prisma 7 • Neon DB
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#261829] bg-[#09060C] py-8 text-xs text-zinc-500">
        <div className="mx-auto max-w-5xl px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            <span className="text-zinc-300 font-medium">Graft Codebase Modernization</span>
            <span>• Kiroween 2026</span>
          </div>
          <span>Next.js 16 • Tailwind v4 • Prisma 7 • Inngest</span>
        </div>
      </footer>
    </div>
  );
}
