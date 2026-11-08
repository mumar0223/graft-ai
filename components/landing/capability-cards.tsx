"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Clock, Zap, Cpu, Terminal, CheckCircle2, GitBranch, ArrowUpRight, ShieldCheck, Flame } from "lucide-react";

export function CapabilityCards() {
  const [activeCard, setActiveCard] = React.useState<number | null>(null);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* ========================================================= */}
      {/* CARD 1: Nightly 02:00 AM Inngest Cron */}
      {/* ========================================================= */}
      <motion.div
        whileHover={{ y: -5 }}
        onHoverStart={() => setActiveCard(0)}
        onHoverEnd={() => setActiveCard(null)}
        className="group relative rounded-2xl border border-[#261829] bg-[#130D16]/90 p-6 shadow-xl backdrop-blur-xl transition-all duration-300 hover:border-[#FF2A5F]/50 hover:shadow-[0_0_30px_rgba(244,63,94,0.2)] flex flex-col justify-between overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-[#FF2A5F]/5 rounded-full blur-3xl pointer-events-none" />

        <div>
          {/* Animated Clock / Node Header */}
          <div className="flex items-center justify-between mb-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.3)]">
              <Clock className="h-5 w-5 animate-pulse" />
            </div>
            <span className="rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#FF2A5F]">
              02:00 AM CRON
            </span>
          </div>

          <h3 className="text-lg font-bold text-white group-hover:text-[#FF2A5F] transition-colors">
            Nightly Inngest Cron Fan-Out
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Durable background workflows fan out simultaneously across all registered micro-repos while you sleep, calculating health scores and opening PRs.
          </p>

          {/* Micro Animation: Animated Fan-Out Nodes */}
          <div className="mt-6 rounded-xl border border-[#261829] bg-[#09060C] p-3.5 space-y-2 font-mono text-[11px]">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>Fan-out: 24 Workers</span>
              </span>
              <span className="text-[#10B981]">Parallel Active</span>
            </div>

            {/* Visual Node Diagram */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex -space-x-1.5 overflow-hidden">
                <div className="inline-block h-6 w-6 rounded-full ring-2 ring-[#09060C] bg-[#FF2A5F]/30 border border-[#FF2A5F] flex items-center justify-center text-[9px] text-white">
                  R1
                </div>
                <div className="inline-block h-6 w-6 rounded-full ring-2 ring-[#09060C] bg-[#38BDF8]/30 border border-[#38BDF8] flex items-center justify-center text-[9px] text-white">
                  R2
                </div>
                <div className="inline-block h-6 w-6 rounded-full ring-2 ring-[#09060C] bg-[#10B981]/30 border border-[#10B981] flex items-center justify-center text-[9px] text-white">
                  R3
                </div>
                <div className="inline-block h-6 w-6 rounded-full ring-2 ring-[#09060C] bg-[#A855F7]/30 border border-[#A855F7] flex items-center justify-center text-[9px] text-white">
                  +21
                </div>
              </div>
              <span className="text-[10px] text-zinc-500 font-mono">0 timeout drops</span>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[#261829] flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <span>Inngest Step Workflows</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-[#FF2A5F]" />
        </div>
      </motion.div>

      {/* ========================================================= */}
      {/* CARD 2: AST & TypeScript Compiler Hunter */}
      {/* ========================================================= */}
      <motion.div
        whileHover={{ y: -5 }}
        onHoverStart={() => setActiveCard(1)}
        onHoverEnd={() => setActiveCard(null)}
        className="group relative rounded-2xl border border-[#261829] bg-[#130D16]/90 p-6 shadow-xl backdrop-blur-xl transition-all duration-300 hover:border-[#38BDF8]/50 hover:shadow-[0_0_30px_rgba(56,189,248,0.2)] flex flex-col justify-between overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-[#38BDF8]/5 rounded-full blur-3xl pointer-events-none" />

        <div>
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8] shadow-[0_0_15px_rgba(56,189,248,0.3)]">
              <Cpu className="h-5 w-5" />
            </div>
            <span className="rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#38BDF8]">
              BABEL &amp; TS 5.8
            </span>
          </div>

          <h3 className="text-lg font-bold text-white group-hover:text-[#38BDF8] transition-colors">
            AST Deprecation Hunter
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Precision syntax tree traversal hunts down dead APIs, Pages router conventions, and outdated React 19 hooks with zero regex hallucinations.
          </p>

          {/* Micro Animation: Animated Syntax Tree Scanner */}
          <div className="mt-6 rounded-xl border border-[#261829] bg-[#09060C] p-3.5 space-y-2 font-mono text-[11px]">
            <div className="flex items-center justify-between text-zinc-400">
              <span>AST Node Traversal</span>
              <span className="text-[#38BDF8]">100% Deterministic</span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-zinc-500">
                <span>CallExpression: router.push()</span>
                <span className="text-[#FF2A5F]">REWRITTEN</span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-zinc-500">
                <span>ImportDeclaration: prisma/config</span>
                <span className="text-[#10B981]">MODERNIZED</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[#261829] flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <span>AST Compiler Visitors</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-[#38BDF8]" />
        </div>
      </motion.div>

      {/* ========================================================= */}
      {/* CARD 3: Isolated Sandbox PR Verifier */}
      {/* ========================================================= */}
      <motion.div
        whileHover={{ y: -5 }}
        onHoverStart={() => setActiveCard(2)}
        onHoverEnd={() => setActiveCard(null)}
        className="group relative rounded-2xl border border-[#261829] bg-[#130D16]/90 p-6 shadow-xl backdrop-blur-xl transition-all duration-300 hover:border-[#10B981]/50 hover:shadow-[0_0_30px_rgba(16,185,129,0.2)] flex flex-col justify-between overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-[#10B981]/5 rounded-full blur-3xl pointer-events-none" />

        <div>
          {/* Header */}
          <div className="flex items-center justify-between mb-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981] shadow-[0_0_15px_rgba(16,185,129,0.3)]">
              <Terminal className="h-5 w-5" />
            </div>
            <span className="rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#10B981]">
              ZERO REGRESSION
            </span>
          </div>

          <h3 className="text-lg font-bold text-white group-hover:text-[#10B981] transition-colors">
            Isolated Sandbox Verifier
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Every proposed diff is sandboxed, compiled through TypeScript, and subjected to your test suites before a PR is opened or merged.
          </p>

          {/* Micro Animation: Animated Test Harness */}
          <div className="mt-6 rounded-xl border border-[#261829] bg-[#09060C] p-3.5 space-y-1.5 font-mono text-[11px]">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Test Harness Pass</span>
              </span>
              <span className="text-[#10B981] font-bold">100%</span>
            </div>
            <div className="text-[10px] text-zinc-500">
              $ tsc --noEmit &amp;&amp; vitest run --passWithNoTests
            </div>
            <div className="text-[10px] text-[#10B981]">
              ✓ 42 tests passed in 1.48s
            </div>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[#261829] flex items-center justify-between text-[11px] font-mono text-zinc-500">
          <span>Sandbox Container Guard</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-[#10B981]" />
        </div>
      </motion.div>
    </div>
  );
}

