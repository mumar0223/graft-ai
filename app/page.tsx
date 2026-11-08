"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  GitPullRequest,
  Code2,
  Terminal,
  Activity,
  Cpu,
  Layers,
  Database,
  ArrowUpRight,
  ShieldCheck,
  Zap,
  Play,
  RotateCw,
  Clock,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

import { StatusBadge } from "@/components/ui/status-badge";
import { CrimsonSwitch } from "@/components/ui/crimson-switch";
import { RadioSelectionCards, RadioOption } from "@/components/ui/radio-selection-card";
import { SessionPill } from "@/components/auth/session-pill";

export default function Home() {
  // Modernization Strategy Selection (Radio Selection Cards)
  const [selectedStrategy, setSelectedStrategy] = React.useState("ast-deep");

  // Autonomous Nightly Cron Switch
  const [nightlyCronActive, setNightlyCronActive] = React.useState(true);
  const [autoVerifyPRs, setAutoVerifyPRs] = React.useState(true);
  const [strictTypeScript, setStrictTypeScript] = React.useState(true);

  // Ingestion & Scanning Simulation States
  const [repoUrl, setRepoUrl] = React.useState("github.com/org/enterprise-monorepo");
  const [isScanning, setIsScanning] = React.useState(false);
  const [scanProgress, setScanProgress] = React.useState(100);
  const [scannedFiles, setScannedFiles] = React.useState(1420);

  const modernizationOptions: RadioOption[] = [
    {
      id: "ast-deep",
      title: "Deep AST Codemod",
      description: "Traverses Babel/TS abstract syntax trees to safely refactor legacy calls without regex hallucinations.",
      badge: "High Precision",
      meta: "Target: Next.js 16 / React 19",
      icon: <Code2 className="h-4 w-4" />,
    },
    {
      id: "inngest-fanout",
      title: "Nightly Cron Fan-Out",
      description: "Distributed Inngest background workers process batches across 500+ micro-repositories in parallel.",
      badge: "Orchestrated",
      meta: "Schedule: 00:00 UTC Daily",
      icon: <Zap className="h-4 w-4" />,
    },
    {
      id: "pr-verification",
      title: "Safe PR Verification",
      description: "Runs isolated typecheck and test harnesses before generating automated pull requests to your default branch.",
      badge: "Zero Regression",
      meta: "Neon + GitHub Check Run",
      icon: <GitPullRequest className="h-4 w-4" />,
    },
  ];

  const handleTriggerScan = () => {
    setIsScanning(true);
    setScanProgress(15);
    const interval = setInterval(() => {
      setScanProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsScanning(false);
          return 100;
        }
        return prev + 25;
      });
    }, 400);
  };

  return (
    <div className="relative min-h-screen bg-[#09060C] text-[#F8FAFC] selection:bg-[#FF2A5F]/30 selection:text-white">
      {/* Dynamic Ambient Crimson Aura */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-crimson-aura opacity-90" />
      <div className="pointer-events-none fixed -top-40 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/10 blur-[140px]" />

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-50 border-b border-[#261829] bg-[#09060C]/80 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/10 text-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.3)]">
                <Layers className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-heading text-lg font-bold tracking-tight text-white">
                    GRAFT
                  </span>
                  <span className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#FF2A5F] border border-[#FF2A5F]/30">
                    2.0
                  </span>
                </div>
                <p className="text-[10px] text-zinc-400 font-mono">
                  Autonomous Modernization Engine
                </p>
              </div>
            </div>

            {/* Status Pills & Better Auth Session Component */}
            <div className="flex items-center gap-3">
              <StatusBadge variant="running" label="INNGEST RUNNING" />
              <SessionPill />
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="mx-auto flex-1 max-w-7xl w-full px-6 py-10 space-y-10">
          {/* Hero Section */}
          <section className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#261829] bg-[#130D16]/90 px-3 py-1 text-xs text-zinc-300 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-[#FF2A5F]" />
              <span>Hyper Crimson Red + Deep Slate Aura UI System</span>
              <span className="text-[#FF2A5F] font-mono">v16.4 / React 19</span>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div>
                <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white">
                  Automate Codebase <br />
                  <span className="text-[#FF2A5F] drop-shadow-[0_0_20px_rgba(255,42,95,0.4)]">
                    Modernization at Scale
                  </span>
                </h1>
                <p className="mt-3 max-w-2xl text-base text-zinc-400">
                  AST deprecation analysis, scheduled Inngest nightly cron fan-out, and safe PR generation
                  backed by Neon PostgreSQL session caching.
                </p>
              </div>

              {/* Quick Metrics Bar */}
              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-[#261829] bg-[#130D16] p-4 backdrop-blur-xl">
                  <div className="text-[11px] font-mono uppercase text-zinc-400">Monitored Repos</div>
                  <div className="text-2xl font-bold text-white mt-1">24</div>
                </div>
                <div className="rounded-xl border border-[#261829] bg-[#130D16] p-4 backdrop-blur-xl">
                  <div className="text-[11px] font-mono uppercase text-zinc-400">AST Patches Merged</div>
                  <div className="text-2xl font-bold text-[#10B981] mt-1">1,894</div>
                </div>
                <div className="rounded-xl border border-[#261829] bg-[#130D16] p-4 backdrop-blur-xl">
                  <div className="text-[11px] font-mono uppercase text-zinc-400">Nightly Fan-Out</div>
                  <div className="text-2xl font-bold text-[#38BDF8] mt-1">Active</div>
                </div>
              </div>
            </div>
          </section>

          {/* Section 1: Radio Selection Cards Primitive */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                  <Cpu className="h-5 w-5 text-[#FF2A5F]" />
                  Modernization Strategy
                </h2>
                <p className="text-xs text-zinc-400">
                  Select an engine architecture mode with active crimson glow borders.
                </p>
              </div>
              <StatusBadge variant="monitoring" label="MONITORING" />
            </div>

            <RadioSelectionCards
              options={modernizationOptions}
              value={selectedStrategy}
              onChange={setSelectedStrategy}
            />
          </section>

          {/* Section 2: Repository Ingestion & Realtime AST Scan Card */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left 2 Cols: Ingestion & Scan Console */}
            <div className="lg:col-span-2 rounded-2xl border border-[#261829] bg-[#130D16] p-6 backdrop-blur-xl shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-[#261829] pb-4 mb-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF2A5F]/15 text-[#FF2A5F]">
                      <Terminal className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">Repository Ingestion Pipeline</h3>
                      <p className="text-xs text-zinc-400">Neon PostgreSQL pooled connection active</p>
                    </div>
                  </div>
                  <StatusBadge variant="connected" label="1 CONNECTED" />
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={repoUrl}
                      onChange={(e) => setRepoUrl(e.target.value)}
                      placeholder="https://github.com/organization/repository"
                      className="w-full rounded-lg border border-[#261829] bg-[#09060C] px-3.5 py-2.5 text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-[#FF2A5F] focus:outline-none focus:ring-1 focus:ring-[#FF2A5F]"
                    />
                  </div>
                  <button
                    onClick={handleTriggerScan}
                    disabled={isScanning}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#FF2A5F] bg-[#FF2A5F] px-5 py-2.5 text-xs font-bold text-white transition-all duration-300 hover:bg-[#E11D48] hover:shadow-[0_0_20px_rgba(255,42,95,0.35)] disabled:opacity-50"
                  >
                    {isScanning ? (
                      <>
                        <RotateCw className="h-3.5 w-3.5 animate-spin" />
                        <span>Analyzing AST...</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Run AST Scan</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Scan Progress Bar */}
                <div className="mt-6 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-zinc-400">AST Nodes Traversed</span>
                    <span className="text-[#38BDF8]">{isScanning ? `${scanProgress}%` : "1,420 files scanned (100%)"}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#09060C] border border-[#261829]">
                    <motion.div
                      className="h-full bg-gradient-to-r from-[#FF2A5F] via-[#F43F5E] to-[#10B981]"
                      initial={{ width: "0%" }}
                      animate={{ width: `${scanProgress}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                </div>

                {/* Detected Issues Feed */}
                <div className="mt-6 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Detected Modernization Candidates
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-start justify-between rounded-lg border border-[#261829] bg-[#09060C]/60 p-3 text-xs">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
                        <div>
                          <div className="font-mono text-zinc-200">app/legacy-route.ts:14</div>
                          <div className="text-zinc-400 text-[11px] mt-0.5">
                            Pages router getInitialProps detected. Refactor to Server Component.
                          </div>
                        </div>
                      </div>
                      <StatusBadge variant="crimson" pulse={false} label="AUTO-FIX READY" />
                    </div>

                    <div className="flex items-start justify-between rounded-lg border border-[#261829] bg-[#09060C]/60 p-3 text-xs">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                        <div>
                          <div className="font-mono text-zinc-200">prisma/schema.prisma:7</div>
                          <div className="text-zinc-400 text-[11px] mt-0.5">
                            Prisma 7 config split completed: URL relocated to prisma.config.ts.
                          </div>
                        </div>
                      </div>
                      <StatusBadge variant="running" pulse={false} label="RESOLVED" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#261829] flex items-center justify-between text-xs text-zinc-500">
                <span>Inngest Event: ast/scan.trigger</span>
                <span className="font-mono">Duration: 1.42s</span>
              </div>
            </div>

            {/* Right 1 Col: Autonomous Configuration (Smooth Crimson Switches) */}
            <div className="rounded-2xl border border-[#261829] bg-[#130D16] p-6 backdrop-blur-xl shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 border-b border-[#261829] pb-4 mb-5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#38BDF8]/15 text-[#38BDF8]">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Autonomous Policy</h3>
                    <p className="text-xs text-zinc-400">Nightly fan-out & verify rules</p>
                  </div>
                </div>

                <div className="space-y-6">
                  {/* Crimson Switch 1 */}
                  <CrimsonSwitch
                    checked={nightlyCronActive}
                    onCheckedChange={setNightlyCronActive}
                    label="Inngest Nightly Cron"
                    description="Orchestrate 00:00 UTC fan-out across all monitored repositories."
                  />

                  {/* Crimson Switch 2 */}
                  <CrimsonSwitch
                    checked={autoVerifyPRs}
                    onCheckedChange={setAutoVerifyPRs}
                    label="Automated PR Verification"
                    description="Run isolated typecheck and test harnesses before branch merging."
                  />

                  {/* Crimson Switch 3 */}
                  <CrimsonSwitch
                    checked={strictTypeScript}
                    onCheckedChange={setStrictTypeScript}
                    label="Strict TypeScript Mode"
                    description="Enforce zero-any policy on generated AST transformation patches."
                  />
                </div>
              </div>

              {/* Status footer card */}
              <div className="mt-8 rounded-xl border border-[#FF2A5F]/20 bg-[#FF2A5F]/5 p-4 text-xs">
                <div className="flex items-center gap-2 text-[#FF2A5F] font-semibold">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Session Caching Active</span>
                </div>
                <p className="mt-1 text-zinc-400 text-[11px] leading-relaxed">
                  Better Auth sessions cached for 5 minutes with Neon connection pooling.
                </p>
              </div>
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="border-t border-[#261829] bg-[#09060C]/90 py-6">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 text-xs text-zinc-500">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              <span>Graft Production Engine</span>
            </div>
            <span>Next.js 16 • Tailwind v4 • Prisma 7 • Better Auth • Inngest</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
