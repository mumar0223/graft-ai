"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Layers,
  LayoutDashboard,
  Search,
  Zap,
  RotateCw,
  GitPullRequest,
  Code2,
  Terminal,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Send,
  Sparkles,
  LogOut,
  FolderGit2,
  Cpu,
  User,
  Sliders,
  Play,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/status-badge";
import { CrimsonSwitch } from "@/components/ui/crimson-switch";

interface DashboardCockpitProps {
  user: {
    id: string;
    name?: string | null;
    email: string;
    avatarUrl?: string | null;
  };
  initialRepositories: Array<{
    id: string;
    name: string;
    fullName: string;
    defaultBranch: string;
    healthScore: number;
    scanFrequency: string;
  }>;
}

export function DashboardCockpit({ user, initialRepositories }: DashboardCockpitProps) {
  const router = useRouter();
  const [prompt, setPrompt] = React.useState("");
  const [activeModel, setActiveModel] = React.useState("Kiroween AST Engine v2");
  const [isScanning, setIsScanning] = React.useState(false);
  const [scanStep, setScanStep] = React.useState("Ready");

  // Autonomous policy switches
  const [nightlyCron, setNightlyCron] = React.useState(true);
  const [autoVerify, setAutoVerify] = React.useState(true);

  // Recent activity stream
  const [activities, setActivities] = React.useState([
    {
      id: "1",
      title: "Repository AST Scan Completed",
      desc: "Scanned enterprise-monorepo: 3 deprecation findings resolved",
      time: "2m ago",
      status: "COMPLETED",
    },
    {
      id: "2",
      title: "Nightly Cron Fan-Out Scheduled",
      desc: "Inngest job set for 00:00 UTC across monitored repositories",
      time: "15m ago",
      status: "QUEUED",
    },
    {
      id: "3",
      title: "Dual-Layer Session Verified",
      desc: "Fast in-memory cache validated against Neon PostgreSQL",
      time: "Just now",
      status: "ACTIVE",
    },
  ]);

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const handleRunScan = () => {
    setIsScanning(true);
    setScanStep("Traversing AST nodes...");
    setTimeout(() => {
      setScanStep("Resolving Prisma 7 & React 19 rules...");
      setTimeout(() => {
        setIsScanning(false);
        setScanStep("Verification Complete (0 syntax errors)");
        setActivities((prev) => [
          {
            id: Date.now().toString(),
            title: "Manual AST Scan Triggered",
            desc: "Analyzed code syntax trees and verified zero regressions",
            time: "Just now",
            status: "COMPLETED",
          },
          ...prev,
        ]);
      }, 900);
    }, 800);
  };

  return (
    <div className="flex flex-1 h-screen overflow-hidden text-zinc-100">
      {/* ========================================================= */}
      {/* 1. LEFT SIDEBAR (Matching Image 4 Layout) */}
      {/* ========================================================= */}
      <aside className="w-64 border-r border-[#261829] bg-[#0E0913]/95 flex flex-col justify-between shrink-0 z-20 backdrop-blur-xl">
        <div className="flex flex-col flex-1 overflow-y-auto">
          {/* Brand Header */}
          <div className="flex items-center gap-3 px-6 h-16 border-b border-[#261829]">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F]">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <div className="font-mono text-sm font-bold tracking-wider text-white">
                GRAFT<span className="text-[#FF2A5F]">.AI</span>
              </div>
              <div className="text-[10px] text-zinc-500 font-mono">Modernization Cockpit</div>
            </div>
          </div>

          {/* Navigation Links Area */}
          <div className="p-4 space-y-6">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 px-3 mb-2">
                Workspace
              </div>
              <div className="space-y-1">
                <Link
                  href="/dashboard"
                  className="flex items-center gap-3 px-3 py-2 rounded-lg bg-[#1F1524] text-white font-medium text-xs border border-[#FF2A5F]/30 shadow-[0_0_12px_rgba(255,42,95,0.2)]"
                >
                  <LayoutDashboard className="h-4 w-4 text-[#FF2A5F]" />
                  <span>Dashboard</span>
                </Link>

                {/* Modular Links List (Prepared as requested: "the sidebar links list is right now empty I will say what to add just you make the layout") */}
                {/* User will supply additional items to plug in here */}
              </div>
            </div>

            {/* Quick Stats Widget */}
            <div className="rounded-xl border border-[#261829] bg-[#130D16] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-zinc-400">
                <span>Health Score</span>
                <span className="text-[#10B981] font-bold">98%</span>
              </div>
              <div className="h-1.5 w-full bg-[#09060C] rounded-full overflow-hidden border border-[#261829]">
                <div className="h-full bg-gradient-to-r from-[#FF2A5F] to-[#10B981] w-[98%]" />
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1">
                <span>Dual-Layer Cache</span>
                <span className="text-[#10B981]">Active</span>
              </div>
            </div>
          </div>
        </div>

        {/* User Profile Pill at Bottom of Sidebar */}
        <div className="p-4 border-t border-[#261829] bg-[#09060C]/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FF2A5F]/20 text-[#FF2A5F] border border-[#FF2A5F]/30">
              <User className="h-3.5 w-3.5" />
            </div>
            <div className="overflow-hidden">
              <div className="text-xs font-medium text-white truncate">{user.name || "Developer"}</div>
              <div className="text-[10px] text-zinc-500 font-mono truncate">{user.email}</div>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            title="Sign out"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-[#FF2A5F] hover:bg-[#FF2A5F]/10 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* 2. CENTER WORKSPACE (Cockpit Layout from Image 4) */}
      {/* ========================================================= */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Top Header Bar */}
        <header className="h-16 border-b border-[#261829] bg-[#0E0913]/80 px-6 flex items-center justify-between shrink-0 backdrop-blur-xl">
          {/* Search Input */}
          <div className="relative w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
            <input
              type="text"
              placeholder="Search repositories, findings, actions..."
              className="w-full rounded-lg border border-[#261829] bg-[#09060C] pl-9 pr-8 py-2 text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-[#FF2A5F] focus:outline-none focus:ring-1 focus:ring-[#FF2A5F]"
            />
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-[#261829] bg-[#130D16] px-1 py-0.5 text-[10px] font-mono text-zinc-500">
              ⌘K
            </span>
          </div>

          {/* Status Pills Bar (Image 4 Style) */}
          <div className="flex items-center gap-3">
            <StatusBadge variant="running" label="INNGEST RUNNING" />
            <StatusBadge variant="connected" label="NEON CONNECTED" />
            <button
              onClick={handleRunScan}
              disabled={isScanning}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF2A5F] bg-[#FF2A5F] px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_0_15px_rgba(255,42,95,0.35)] transition-all hover:bg-[#E11D48] disabled:opacity-50"
            >
              {isScanning ? (
                <>
                  <RotateCw className="h-3 w-3 animate-spin" />
                  <span>Scanning...</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 fill-current" />
                  <span>New AST Scan</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Center Scrollable Cockpit Content */}
        <main className="flex-1 overflow-y-auto p-8 space-y-8 flex flex-col justify-between">
          <div className="space-y-8 max-w-4xl mx-auto w-full">
            {/* Agent Greeting Header */}
            <div className="text-center pt-4 space-y-3">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] shadow-[0_0_25px_rgba(255,42,95,0.35)] mb-1">
                <Sparkles className="h-6 w-6" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Graft Modernization Agent
              </h1>
              <p className="text-xs text-zinc-400 max-w-lg mx-auto">
                Your central cockpit for automated AST deprecation scans, Inngest nightly cron fan-outs, and verified PR generation.
              </p>
            </div>

            {/* 2x2 Action Cards Grid (Exact Style from Image 4) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Card 1 */}
              <div
                onClick={handleRunScan}
                className="group cursor-pointer rounded-xl border border-[#261829] bg-[#130D16] p-5 shadow-lg backdrop-blur-xl transition-all duration-300 hover:border-[#FF2A5F]/50 hover:bg-[#130D16]/90 hover:shadow-[0_0_20px_rgba(244,63,94,0.18)]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8]">
                    <Code2 className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white group-hover:text-[#FF2A5F] transition-colors">
                      AST Deprecation Scanner
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Traverse syntax trees for Pages router, React 19, and Prisma 7 syntax.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 2 */}
              <div className="group cursor-pointer rounded-xl border border-[#261829] bg-[#130D16] p-5 shadow-lg backdrop-blur-xl transition-all duration-300 hover:border-[#FF2A5F]/50 hover:bg-[#130D16]/90 hover:shadow-[0_0_20px_rgba(244,63,94,0.18)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#10B981]/40 bg-[#10B981]/15 text-[#10B981]">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white group-hover:text-[#FF2A5F] transition-colors">
                      Inngest Nightly Cron
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Batch fan-out across all registered repositories at 00:00 UTC.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 3 */}
              <div className="group cursor-pointer rounded-xl border border-[#261829] bg-[#130D16] p-5 shadow-lg backdrop-blur-xl transition-all duration-300 hover:border-[#FF2A5F]/50 hover:bg-[#130D16]/90 hover:shadow-[0_0_20px_rgba(244,63,94,0.18)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#A855F7]/40 bg-[#A855F7]/15 text-[#A855F7]">
                    <GitPullRequest className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white group-hover:text-[#FF2A5F] transition-colors">
                      PR Verification Sandbox
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Run isolated typechecking and unit test harnesses before branch merging.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 4 */}
              <div className="group cursor-pointer rounded-xl border border-[#261829] bg-[#130D16] p-5 shadow-lg backdrop-blur-xl transition-all duration-300 hover:border-[#FF2A5F]/50 hover:bg-[#130D16]/90 hover:shadow-[0_0_20px_rgba(244,63,94,0.18)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white group-hover:text-[#FF2A5F] transition-colors">
                      Dual-Layer Session Cache
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      In-memory LRU cache validated against Neon PostgreSQL tables.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* AST Scanner Status Terminal */}
            <div className="rounded-xl border border-[#261829] bg-[#09060C] p-4 font-mono text-xs space-y-2">
              <div className="flex items-center justify-between text-zinc-400 border-b border-[#261829] pb-2">
                <span className="flex items-center gap-2">
                  <Terminal className="h-3.5 w-3.5 text-[#FF2A5F]" />
                  <span>AST Pipeline Status</span>
                </span>
                <span className="text-[#10B981]">{scanStep}</span>
              </div>
              <div className="text-zinc-500 text-[11px] pt-1">
                // Repositories Scanned: {initialRepositories.length || "1 active monorepo"} • Engine: {activeModel}
              </div>
            </div>
          </div>

          {/* Bottom Prompt / Command Bar (Matching Image 4) */}
          <div className="max-w-4xl mx-auto w-full pt-4">
            <div className="relative rounded-2xl border border-[#261829] bg-[#130D16]/95 p-3 shadow-2xl backdrop-blur-2xl">
              <textarea
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe what you want to modernise — e.g. 'Migrate Pages router to Next.js 16 App Router Server Components'..."
                className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none resize-none px-2 py-1"
              />
              <div className="flex items-center justify-between pt-2 border-t border-[#261829] px-1">
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-[#261829] bg-[#09060C] px-3 py-1 text-[11px] font-mono text-zinc-400 flex items-center gap-1.5">
                    <Sparkles className="h-3 w-3 text-[#FF2A5F]" />
                    <span>{activeModel}</span>
                  </span>
                </div>
                <button
                  onClick={handleRunScan}
                  disabled={isScanning}
                  className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF2A5F] text-white shadow-[0_0_12px_rgba(255,42,95,0.4)] transition-all hover:bg-[#E11D48] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* ========================================================= */}
      {/* 3. RIGHT SIDEBAR (Tools & Activity Stream from Image 4) */}
      {/* ========================================================= */}
      <aside className="w-72 border-l border-[#261829] bg-[#0E0913]/95 p-5 hidden xl:flex flex-col justify-between shrink-0 z-20 backdrop-blur-xl">
        <div className="space-y-6">
          {/* Agent Tools Widget */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-zinc-400">
              <span>Agent Tools</span>
              <span className="text-[#10B981]">Ready</span>
            </div>
            <div className="rounded-xl border border-[#261829] bg-[#130D16] p-4 text-center">
              <div className="h-8 w-8 mx-auto rounded-lg bg-[#261829] text-zinc-400 flex items-center justify-center mb-2">
                <Cpu className="h-4 w-4" />
              </div>
              <p className="text-xs text-zinc-300 font-medium">Babel AST Visitor Active</p>
              <p className="text-[11px] text-zinc-500 mt-1">Tools trigger automatically on Inngest events.</p>
            </div>
          </div>

          {/* Autonomous Configuration Toggles */}
          <div className="space-y-3 pt-2">
            <div className="text-xs font-mono uppercase tracking-wider text-zinc-400">
              Autonomous Policies
            </div>
            <div className="space-y-3">
              <CrimsonSwitch
                checked={nightlyCron}
                onCheckedChange={setNightlyCron}
                label="Nightly Cron"
                description="00:00 UTC Inngest fan-out"
              />
              <CrimsonSwitch
                checked={autoVerify}
                onCheckedChange={setAutoVerify}
                label="PR Sandbox"
                description="Typecheck before PR creation"
              />
            </div>
          </div>

          {/* Recent Activity Feed (Image 4 Style) */}
          <div className="space-y-3 pt-2">
            <div className="text-xs font-mono uppercase tracking-wider text-zinc-400">
              Recent Activity
            </div>
            <div className="space-y-2.5">
              {activities.map((act) => (
                <div key={act.id} className="rounded-lg border border-[#261829] bg-[#130D16] p-3 text-xs space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                    <span className="font-semibold text-zinc-200 truncate">{act.title}</span>
                  </div>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">{act.desc}</p>
                  <span className="text-[10px] text-zinc-600 font-mono block pt-0.5">{act.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Info */}
        <div className="pt-4 border-t border-[#261829] text-[10px] font-mono text-zinc-500 flex items-center justify-between">
          <span>Kiroween 2026</span>
          <span className="text-[#FF2A5F]">Graft 2.0</span>
        </div>
      </aside>
    </div>
  );
}
