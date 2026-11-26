"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  FolderGit2,
  ShieldAlert,
  Cpu,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { CodebaseMapShowcase } from "./codebase-map-showcase";
import { SecurityWatchShowcase } from "./security-watch-showcase";
import { MigrationDiffShowcase } from "./migration-diff-showcase";
import { AutomationsPipelineShowcase } from "./automations-pipeline-showcase";

export function AlternatingShowcaseSection() {
  return (
    <div className="space-y-28 md:space-y-36">
      {/* ========================================================= */}
      {/* CARD 1: 3D CODEBASE MAP (Left Copy <--> Right Window)     */}
      {/* ========================================================= */}
      <div id="architecture" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center scroll-mt-28">
        {/* Copy Column */}
        <div className="lg:col-span-5 space-y-6 text-left order-1 lg:order-1">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-3.5 py-1 text-xs font-mono font-bold text-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.2)]">
            <FolderGit2 className="h-3.5 w-3.5" />
            <span>3D CODEBASE MAP &amp; ARCHAEOLOGIST</span>
          </div>

          <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            Navigate your architecture in real-time 3D.
          </h3>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed font-sans">
            Visualize entire monorepos as an interactive 3D dependency universe.
            Detect circular dependency deadlocks, isolate deprecated API call
            sites, and unearth automated refactoring roadmaps before making
            structural changes.
          </p>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>
                AST-level risk cluster identification and node tagging
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>
                Automated Archaeologist hardening and modernization roadmaps
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>
                Live multi-package dependency topology with instant filter pills
              </span>
            </div>
          </div>

          <div className="pt-2">
            <Link
              href="/dashboard/codebase-map"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#FF2A5F] hover:text-[#ff527c] transition-colors group"
            >
              <span>Explore 3D Codebase Map</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>

        {/* Showcase App Window Column */}
        <div className="lg:col-span-7 order-2 lg:order-2 w-full">
          <CodebaseMapShowcase />
        </div>
      </div>

      {/* ========================================================= */}
      {/* CARD 2: SECURITY WATCH (Left Window <--> Right Copy)      */}
      {/* ========================================================= */}
      <div id="security" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center scroll-mt-28">
        {/* Showcase App Window Column */}
        <div className="lg:col-span-7 order-2 lg:order-1 w-full">
          <SecurityWatchShowcase />
        </div>

        {/* Copy Column */}
        <div className="lg:col-span-5 space-y-6 text-left order-1 lg:order-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-3.5 py-1 text-xs font-mono font-bold text-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.2)]">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>SECURITY WATCH &amp; CVE SENTINEL</span>
          </div>

          <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            Works autonomously, guards against zero-days.
          </h3>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed font-sans">
            Continuous OSV.dev sentinel tracking CVEs across every monorepo.
            Mathematical AST compatibility checks verify whether a patch breaks
            your call signatures before a single line of production code is
            modified.
          </p>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>
                Real-time OSV.dev vulnerability ingestion and threat ranking
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>
                AST compatibility verdict proving zero breaking API changes
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>
                One-click safe PR generation with verified, compiler-checked
                fixes
              </span>
            </div>
          </div>

          <div className="pt-2">
            <Link
              href="/dashboard/vulnerabilities"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#FF2A5F] hover:text-[#ff527c] transition-colors group"
            >
              <span>Explore Security Watch</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* CARD 3: MIGRATION STUDIO (Left Copy <--> Right Window)    */}
      {/* ========================================================= */}
      <div id="codemods" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center scroll-mt-28">
        {/* Copy Column */}
        <div className="lg:col-span-5 space-y-6 text-left order-1 lg:order-1">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-3.5 py-1 text-xs font-mono font-bold text-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.2)]">
            <Cpu className="h-3.5 w-3.5" />
            <span>MIGRATION STUDIO SPLIT DIFF</span>
          </div>

          <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            Deterministic codemods without regressions.
          </h3>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed font-sans">
            Transform legacy codebases with compiler-grade precision. Inspect
            side-by-side split diffs verified in isolated E2B micro-VM sandboxes
            before opening a pull request, guaranteeing clean builds and zero
            hallucinated edits.
          </p>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>
                Side-by-side split &amp; unified visual diffing at 100% desktop
                scale
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>
                Isolated E2B micro-VM verification gate before pushing
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>
                Parsed by the TypeScript compiler, verified in a sandbox, and pushed only after your approval
              </span>
            </div>
          </div>

          <div className="pt-2">
            <Link
              href="/dashboard/migration-studio"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#FF2A5F] hover:text-[#ff527c] transition-colors group"
            >
              <span>Explore Migration Studio</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>

        {/* Showcase App Window Column */}
        <div className="lg:col-span-7 order-2 lg:order-2 w-full">
          <MigrationDiffShowcase />
        </div>
      </div>

      {/* ========================================================= */}
      {/* CARD 4: NIGHTLY PIPELINE (Left Window <--> Right Copy)    */}
      {/* ========================================================= */}
      <div id="pipeline" className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center scroll-mt-28">
        {/* Showcase App Window Column */}
        <div className="lg:col-span-7 order-2 lg:order-1 w-full">
          <AutomationsPipelineShowcase />
        </div>

        {/* Copy Column */}
        <div className="lg:col-span-5 space-y-6 text-left order-1 lg:order-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-3.5 py-1 text-xs font-mono font-bold text-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.2)]">
            <Clock className="h-3.5 w-3.5" />
            <span>NIGHTLY 5-STAGE PIPELINE</span>
          </div>

          <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            Autonomous sweeps while you sleep.
          </h3>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed font-sans">
            Scheduled Inngest durable workflows that run 5-stage modernization
            sweeps across all repositories: dependency auditing, AST parsing,
            codemod application, and sandbox test verification with automated
            pull requests.
          </p>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>5-stage durable Inngest workflow orchestrator</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>Live tool-call telemetry and real-time execution logs</span>
            </div>
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-zinc-300">
              <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
              <span>
                Automated pull requests with verified unit test suites
              </span>
            </div>
          </div>

          <div className="pt-2">
            <Link
              href="/dashboard/automations"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#FF2A5F] hover:text-[#ff527c] transition-colors group"
            >
              <span>Explore Nightly Automations</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
