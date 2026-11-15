"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock,
  Play,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Terminal,
  GitBranch,
  ExternalLink,
  X,
  Save,
  Zap,
  ChevronDown,
  Check,
  Loader2,
} from "lucide-react";
import { VirtualCursor } from "./virtual-cursor";

type AutomationSubPage = "overview" | "schedule" | "cockpit";

interface StageTelemetry {
  id: number;
  name: string;
  shortName: string;
  desc: string;
  diagDesc: string;
  duration: string;
  retries: string;
  concurrency: string;
  toolCalls: string[];
  logs: string[];
}

const PIPELINE_STAGES: StageTelemetry[] = [
  {
    id: 1,
    name: "Dependency Sentinel",
    shortName: "Dependency Sentinel",
    desc: "Package manifest & semver drift audit",
    diagDesc:
      "Scans package manifests across monorepo workspaces for outdated semver ranges and OSV advisories.",
    duration: "1.49s",
    retries: "0 / 3 (Healthy)",
    concurrency: "Limit 5",
    toolCalls: [
      "read_package_json",
      "parallel_npm_registry",
      "semver_diff_evaluator",
    ],
    logs: [
      "[DependencySentinel] Fetched live package.json (SHA: e4c8a19d) in acme-cloud/hyper-gateway.",
      "[DependencySentinel] Completed high-throughput parallel NPM registry audit across 57 packages.",
      "[DependencySentinel] Detected 43 outdated dependencies (25 Major/Minor, 18 Patch).",
      "[DependencySentinel] Key drift detected: @ai-sdk/amazon-bedrock (3.0.11 -> ^3.0.135), next (15.2.1 -> 16.4.1).",
    ],
  },
  {
    id: 2,
    name: "Deep AST Archaeologist",
    shortName: "Deep AST Archaeologist",
    desc: "Traversing code AST for deprecated symbols",
    diagDesc:
      "Performs deep Babel/TypeScript AST static analysis to spot deprecated APIs and runtime risks.",
    duration: "12.99s",
    retries: "0 / 3 (Healthy)",
    concurrency: "Limit 5",
    toolCalls: [
      "ast_grep_walker",
      "ts_morph_analyzer",
      "codebase_doctor_evaluator",
    ],
    logs: [
      "[ASTArchaeologist] Scanning source code files across acme-cloud/hyper-gateway (30 files)",
      "[ASTArchaeologist] Deep AST scan completed for NPM stack. Locked 3 modernization findings into PostgreSQL.",
      "[ASTArchaeologist] Updated 3D architecture graph & refreshed repository health score to 96%.",
    ],
  },
  {
    id: 3,
    name: "AI Codemod Synthesizer",
    shortName: "AI Codemod Synthesizer",
    desc: "AI Agents system executing tool calls & diffs",
    diagDesc:
      "Autonomous AI Agents invoke tools to author modern replacement patches preserving business invariants.",
    duration: "30.16s",
    retries: "0 / 3 (Healthy)",
    concurrency: "Limit 5",
    toolCalls: ["gemini_vertex_ai", "prompt_architect", "diff_synthesizer"],
    logs: [
      "[AICodemod] Grounding prompt with Google Vertex AI (Gemini 2.5 Flash) for TypeScript.",
      "[AICodemod] Synthesized verified codemod patches in 30.16s preserving API invariants.",
      "[AICodemod] Generated unified replacement diff for package.json.",
    ],
  },
  {
    id: 4,
    name: "Isolated Sandbox Verification",
    shortName: "Isolated Sandbox Verification",
    desc: "Isolated test & typecheck (Auto-retries 3x)",
    diagDesc:
      "Spawns isolated E2B cloud micro-VM to verify TypeScript AST compilation and unit test suites.",
    duration: "4.10s",
    retries: "0 / 3 (Healthy)",
    concurrency: "Limit 5",
    toolCalls: [
      "e2b_cloud_sandbox",
      "isolated_container_runner",
      "ast_invariant_check",
    ],
    logs: [
      "[SandboxVerify] Spawned authentic E2B cloud micro-VM (Sandbox ID: sb-98a4f2c1).",
      "[SandboxVerify] Executed TypeScript syntax tree invariant checks in cloud sandbox.",
      "[SandboxVerify] Verification Gate Passed: 0 syntax or AST invariant errors detected (Exit Code 0).",
    ],
  },
  {
    id: 5,
    name: "Autonomous PR Generation",
    shortName: "Autonomous PR Generation",
    desc: "Branch creation & verified GitHub PR synthesis",
    diagDesc:
      "Pushes verified modernization branch to GitHub and formats complete PR summary with test receipts.",
    duration: "2.63s",
    retries: "0 / 3 (Healthy)",
    concurrency: "Limit 5",
    toolCalls: [
      "github_git_refs_api",
      "github_pull_request_api",
      "repo_health_updater",
    ],
    logs: [
      "[PRGenerator] Created authentic GitHub branch 'graft/modernize-hyper-gateway-4569' (Base SHA: 38c9a128).",
      "[PRGenerator] Formatted pull request 'chore(modernize): upgrade 43 dependencies and verify AST invariants' with automated verification receipts.",
      "[PRGenerator] Autonomous modernization sweep completed successfully in 2.63s.",
    ],
  },
];

const CONNECTED_REPOS = [
  {
    id: "hyper-gateway",
    name: "hyper-gateway",
    fullName: "acme-cloud/hyper-gateway",
    branch: "main",
    lang: "TypeScript",
    health: 76,
    hasRuns: true,
  },
  {
    id: "neural-crop-vision",
    name: "neural-crop-vision",
    fullName: "acme-cloud/neural-crop-vision",
    branch: "main",
    lang: "TypeScript",
    health: 96,
    hasRuns: false,
  },
  {
    id: "aegis-edge-router",
    name: "aegis-edge-router",
    fullName: "acme-cloud/aegis-edge-router",
    branch: "main",
    lang: "TypeScript",
    health: 92,
    hasRuns: true,
  },
  {
    id: "fintech-ledger-v4",
    name: "fintech-ledger-v4",
    fullName: "acme-cloud/fintech-ledger-v4",
    branch: "main",
    lang: "TypeScript",
    health: 95,
    hasRuns: true,
  },
];

export function AutomationsPipelineShowcase() {
  const [userInteracting, setUserInteracting] = React.useState(false);
  const userTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  // Navigation & Active Selection States
  const [subPage, setSubPage] = React.useState<AutomationSubPage>("overview");
  const [selectedRepoId, setSelectedRepoId] =
    React.useState<string>("hyper-gateway");
  const [activeStageId, setActiveStageId] = React.useState<number>(5);
  const [isRunningSweep, setIsRunningSweep] = React.useState(false);
  const [policyActive, setPolicyActive] = React.useState(true);
  const [period, setPeriod] = React.useState<"AM" | "PM">("AM");
  const [policySaved, setPolicySaved] = React.useState(false);

  // Virtual Cursor State
  const [cursorPos, setCursorPos] = React.useState<{ x: number; y: number }>({
    x: 74,
    y: 62,
  });
  const [isClicking, setIsClicking] = React.useState(false);
  const [cursorLabel, setCursorLabel] = React.useState<string | undefined>(
    undefined,
  );

  const handleUserActivity = () => {
    setUserInteracting(true);
    if (userTimeoutRef.current) clearTimeout(userTimeoutRef.current);
    userTimeoutRef.current = setTimeout(() => {
      setUserInteracting(false);
    }, 9000);
  };

  const triggerClick = (cb?: () => void) => {
    setIsClicking(true);
    cb?.();
    setTimeout(() => setIsClicking(false), 250);
  };

  // Master Autonomous Choreography Loop (Matches Recording 2026-11-14 231203.mp4)
  React.useEffect(() => {
    if (userInteracting) return;

    const timers: NodeJS.Timeout[] = [];

    if (subPage === "overview") {
      setSelectedRepoId("hyper-gateway");
      setActiveStageId(5);

      // 1. Click Stage 4 (Isolated Sandbox Verification) on the right preview card (00:02 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 76, y: 54 });
          setCursorLabel("Inspecting Sandbox Stage");
        }, 900),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setActiveStageId(4);
          });
        }, 1700),
      );

      // 2. Click Stage 2 (Deep AST Archaeologist) on the right preview card (00:03 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 76, y: 39 });
          setCursorLabel("Inspecting AST Stage");
        }, 2800),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setActiveStageId(2);
          });
        }, 3500),
      );

      // 3. Click Stage 1 (Dependency Sentinel) on the right preview card (00:04 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 76, y: 31 });
          setCursorLabel("Inspecting Sentinel Stage");
        }, 4600),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setActiveStageId(1);
          });
        }, 5300),
      );

      // 4. Move cursor to "Configure Schedule ->" on the 2nd repo row (neural-crop-vision) & click (00:05 - 00:07 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 47.5, y: 43.5 });
          setCursorLabel("Configuring Nightly Policy");
        }, 6500),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setSelectedRepoId("neural-crop-vision");
            setSubPage("schedule");
            setCursorLabel(undefined);
          });
        }, 7400),
      );
    } else if (subPage === "schedule") {
      // On Automated Modernization Policy Page (00:08 - 00:10 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 36, y: 58 });
          setCursorLabel("Daily Sweep @ 02:00:00 AM");
        }, 900),
      );

      // Move cursor to "<- Back to Automations" (top-left) and click
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 8.5, y: 5.5 });
          setCursorLabel("Returning to Pipelines");
        }, 2600),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setSelectedRepoId("hyper-gateway");
            setActiveStageId(5);
            setSubPage("cockpit");
            setCursorLabel(undefined);
          });
        }, 3500),
      );
    } else if (subPage === "cockpit") {
      // On Fullscreen Autonomous Modernization Pipeline Cockpit (00:15 - 00:22 in video)
      setActiveStageId(5);

      // 1. Move cursor to Stage 1 (Dependency Sentinel) in left column & click (00:16 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 23, y: 44 });
          setCursorLabel("Inspecting Stage 1 Telemetry");
        }, 1000),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setActiveStageId(1);
          });
        }, 1800),
      );

      // 2. Move cursor to Stage 3 (AI Codemod Synthesizer) in left column & click (00:17 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 23, y: 65 });
          setCursorLabel("Inspecting AI Codemod Stage");
        }, 3100),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setActiveStageId(3);
          });
        }, 3900),
      );

      // 3. Move cursor to "Review Staged Diffs ->" green button in completion banner (00:18 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 86.5, y: 21.5 });
          setCursorLabel("Verified Diffs Ready");
        }, 5400),
      );

      // 4. Loop back to Overview page smoothly
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 8.5, y: 5.5 });
          setCursorLabel("Back to Automations");
        }, 7200),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setSubPage("overview");
            setCursorLabel(undefined);
          });
        }, 8000),
      );
    }

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [subPage, userInteracting]);

  const currentStage =
    PIPELINE_STAGES.find((s) => s.id === activeStageId) || PIPELINE_STAGES[4];
  const selectedRepoObj =
    CONNECTED_REPOS.find((r) => r.id === selectedRepoId) || CONNECTED_REPOS[0];

  const handleManualSweep = () => {
    setIsRunningSweep(true);
    setTimeout(() => setIsRunningSweep(false), 1500);
  };

  return (
    <div
      onMouseMove={handleUserActivity}
      onClick={handleUserActivity}
      className="relative mx-auto w-full max-w-[1280px] rounded-2xl border border-[#26142A] bg-[#09050C] shadow-[0_30px_100px_rgba(0,0,0,0.95)] overflow-hidden text-left font-sans select-none"
    >
      {/* Ambient Top Magenta Glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-[320px] w-[680px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/[0.07] blur-[120px]" />

      {/* Autonomous Virtual Cursor */}
      <VirtualCursor
        x={cursorPos.x}
        y={cursorPos.y}
        isClicking={isClicking}
        visible={!userInteracting}
        label={cursorLabel}
      />

      {/* Main Content Container */}
      <div className="min-h-[680px] p-5 sm:p-7 bg-[#09050C]">
        <AnimatePresence mode="wait">
          {subPage === "overview" && (
            /* =============================================================== */
            /* SUB-PAGE 1: AUTONOMOUS MODERNIZATION PIPELINES OVERVIEW         */
            /* =============================================================== */
            <motion.div
              key="automations-overview"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Top Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#1F1124] pb-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#FF2A5F]">
                    <Zap className="h-3 w-3" />
                    <span>MODERNIZATION ENGINE</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    Autonomous Modernization Pipelines
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Continuous dependency sentinels, AST archaeological scans,
                    and verified GitHub resurrection PRs.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSubPage("schedule")}
                  className="inline-flex items-center gap-2 rounded-full border border-[#2C1833] bg-[#140A19] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-[#FF2A5F]/50 hover:text-white transition-all cursor-pointer self-start sm:self-auto"
                >
                  <Clock className="h-3.5 w-3.5 text-[#FF2A5F]" />
                  <span>Configure Schedule & Timings</span>
                </button>
              </div>

              {/* 2-Column Body: Connected Repo Cards (7 Cols) + Right Pipeline Card (5 Cols) */}
              <div className="grid grid-cols-12 gap-6">
                {/* Left Column: Filter + 4 Repo Cards */}
                <div className="col-span-12 lg:col-span-7 space-y-3.5">
                  <input
                    type="text"
                    readOnly
                    placeholder="Filter connected repositories by name, owner, or language..."
                    className="w-full rounded-xl border border-[#241429] bg-[#110915] px-4 py-2.5 text-xs text-zinc-300 placeholder-zinc-500 outline-none"
                  />

                  <div className="space-y-3">
                    {CONNECTED_REPOS.map((repo) => {
                      const isSelected = selectedRepoId === repo.id;
                      return (
                        <div
                          key={repo.id}
                          onClick={() => setSelectedRepoId(repo.id)}
                          className={`rounded-2xl border p-4 transition-all cursor-pointer ${
                            isSelected
                              ? "border-[#FF2A5F]/60 bg-[#140A19] shadow-[0_0_30px_rgba(255,42,95,0.12)]"
                              : "border-[#241329] bg-[#110915] hover:border-[#FF2A5F]/30"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div
                                className={`flex h-9 w-9 items-center justify-center rounded-xl border font-mono text-xs ${
                                  isSelected
                                    ? "border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F]"
                                    : "border-[#28162E] bg-[#160C1C] text-zinc-400"
                                }`}
                              >
                                <Terminal className="h-4 w-4" />
                              </div>
                              <div>
                                <div className="text-sm font-bold text-white">
                                  {repo.name}
                                </div>
                                <div className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-400 mt-0.5">
                                  <GitBranch className="h-3 w-3" />
                                  <span>{repo.branch}</span>
                                  <span>•</span>
                                  <span>{repo.lang}</span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedRepoId(repo.id);
                                setSubPage("schedule");
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full border border-[#2A1730] bg-[#170C1D] px-3.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:border-[#FF2A5F]/50 hover:text-white transition-all cursor-pointer"
                            >
                              <Clock className="h-3 w-3 text-[#FF2A5F]" />
                              <span>Configure Schedule</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>

                          <div className="mt-3.5 flex items-center gap-3">
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-400">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              <span>ARMED & ACTIVE</span>
                            </span>
                            <span className="font-mono text-[11px] text-zinc-400">
                              Health:{" "}
                              <strong className="text-zinc-200">
                                {repo.health}%
                              </strong>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right Column: Sticky Pipeline Telemetry Card */}
                <div className="col-span-12 lg:col-span-5">
                  <div className="rounded-2xl border border-[#26142A] bg-[#110915] p-4 space-y-3.5">
                    {/* Card Header */}
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                          <span className="h-2 w-2 rounded-full bg-emerald-400" />
                          <span>PIPELINE VERIFIED</span>
                        </div>
                        <div className="font-mono text-xs font-bold text-white mt-0.5">
                          {selectedRepoObj.fullName}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleManualSweep}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2A5F] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_0_18px_rgba(255,42,95,0.4)] hover:bg-[#FF2A5F]/90 transition-all cursor-pointer"
                      >
                        {isRunningSweep ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Play className="h-3 w-3 fill-current" />
                        )}
                        <span>Run Sweep</span>
                      </button>
                    </div>

                    {/* Green Completion Bar */}
                    <div className="flex items-center justify-between rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs">
                      <div className="flex items-center gap-2 truncate text-emerald-300 font-medium">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        <span className="truncate">
                          All 5 stages completed! Exit Code 0 in Cloud M...
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 font-mono text-[10px] font-bold text-black">
                          Review Diffs →
                        </span>
                        <X className="h-3.5 w-3.5 text-zinc-400" />
                      </div>
                    </div>

                    {/* 5 Compact Stage Stepper Rows */}
                    <div className="space-y-2">
                      {PIPELINE_STAGES.map((st) => {
                        const isSelected = activeStageId === st.id;
                        return (
                          <div
                            key={st.id}
                            onClick={() => setActiveStageId(st.id)}
                            className={`flex items-center justify-between rounded-xl border px-3 py-2.5 transition-all cursor-pointer ${
                              isSelected
                                ? "border-[#FF2A5F] bg-[#180C1E] shadow-[0_0_20px_rgba(255,42,95,0.18)]"
                                : "border-[#221327] bg-[#0D0711] hover:border-[#FF2A5F]/40"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                              <div>
                                <div className="text-xs font-bold text-white">
                                  {st.shortName}
                                </div>
                                <div className="text-[10px] text-zinc-400">
                                  {st.desc}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 font-mono">
                              <span className="text-[11px] text-zinc-400">
                                {st.duration}
                              </span>
                              <span className="rounded border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400">
                                DONE
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Selected Stage Mini Diagnostics Box */}
                    <div className="rounded-xl border border-[#241429] bg-[#0C0610] p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          <Terminal className="h-3.5 w-3.5 text-[#FF2A5F]" />
                          <span>
                            Stage {currentStage.id}: {currentStage.shortName}
                          </span>
                        </div>
                        <span className="rounded border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-400">
                          VERIFIED
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="font-mono text-[9px] font-bold uppercase tracking-widest text-zinc-500">
                          AI AGENT TOOL CALLS
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {currentStage.toolCalls.map((tc) => (
                            <span
                              key={tc}
                              className="rounded border border-[#28162E] bg-[#140B1A] px-2 py-0.5 font-mono text-[10px] text-zinc-300"
                            >
                              {tc}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between font-mono text-[9px] text-zinc-500">
                          <span className="font-bold uppercase tracking-widest">
                            &gt;_ FINAL TERMINAL EXECUTION LOGS
                          </span>
                          <span>Stored</span>
                        </div>
                        <div className="rounded-lg border border-[#1E1023] bg-[#08040B] p-2.5 font-mono text-[10px] space-y-1 text-zinc-300 max-h-28 overflow-y-auto leading-relaxed">
                          {currentStage.logs.map((line, i) => (
                            <div key={i} className="truncate">
                              {line}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Bottom Fullscreen Cockpit Link Button */}
                    <button
                      type="button"
                      onClick={() => setSubPage("cockpit")}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#2A1730] bg-[#150B1B] py-2 text-xs font-medium text-zinc-300 hover:border-[#FF2A5F]/50 hover:text-white transition-all cursor-pointer"
                    >
                      <span>View Fullscreen Pipeline Page</span>
                      <ExternalLink className="h-3 w-3 text-[#FF2A5F]" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {subPage === "schedule" && (
            /* =============================================================== */
            /* SUB-PAGE 2: AUTOMATED MODERNIZATION POLICY (SCHEDULE SETTINGS)  */
            /* =============================================================== */
            <motion.div
              key="automations-schedule"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              {/* Top Back Link */}
              <button
                type="button"
                onClick={() => setSubPage("overview")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Automations</span>
              </button>

              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#1F1124] pb-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#FF2A5F]">
                    <Clock className="h-3 w-3" />
                    <span>SCHEDULING & TIMING SETTINGS</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    Automated Modernization Policy
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Configure precise execution timing, custom intervals, and
                    recurring AST sweeps.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPolicySaved(true);
                    setTimeout(() => setPolicySaved(false), 1500);
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-[#FF2A5F] px-5 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(255,42,95,0.45)] hover:bg-[#FF2A5F]/90 transition-all cursor-pointer self-start sm:self-auto"
                >
                  {policySaved ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Policy Saved</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      <span>Save Policy</span>
                    </>
                  )}
                </button>
              </div>

              {/* 2-Column Policy Grid */}
              <div className="grid grid-cols-12 gap-6">
                {/* Left Column (7 Cols): Target Repo + Execution Policy */}
                <div className="col-span-12 lg:col-span-7 space-y-4">
                  {/* Target Repository Card */}
                  <div className="rounded-2xl border border-[#241329] bg-[#110915] p-5 space-y-3">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-bold uppercase tracking-wider text-zinc-300">
                        TARGET REPOSITORY
                      </span>
                      <span className="text-zinc-500">4 connected</span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-[#FF2A5F]/60 bg-[#180C1E] px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#FF2A5F]" />
                        <div>
                          <div className="text-xs font-bold text-white">
                            {selectedRepoObj.name}
                          </div>
                          <div className="font-mono text-[11px] text-zinc-400">
                            {selectedRepoObj.fullName}
                          </div>
                        </div>
                      </div>
                      <CheckCircle2 className="h-4 w-4 text-[#FF2A5F]" />
                    </div>
                  </div>

                  {/* Modernization Execution Policy Card */}
                  <div className="rounded-2xl border border-[#241329] bg-[#110915] p-5 space-y-5">
                    <div className="flex items-center justify-between border-b border-[#1F1124] pb-4">
                      <div>
                        <div className="text-sm font-bold text-white">
                          Modernization Execution Policy
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          Control automatic trigger cadence for AST sweeps and
                          resurrection PRs.
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-medium text-zinc-300">
                          Automations Active
                        </span>
                        <button
                          type="button"
                          onClick={() => setPolicyActive((a) => !a)}
                          className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                            policyActive ? "bg-[#FF2A5F]" : "bg-zinc-700"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                              policyActive ? "left-5" : "left-0.5"
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Scan Frequency & Recurrence Mode */}
                    <div className="space-y-2">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                        SCAN FREQUENCY & RECURRENCE MODE
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-[#2A1730] bg-[#0C0610] px-4 py-3">
                        <div>
                          <div className="text-xs font-bold text-white">
                            Everyday (Daily Sweep)
                          </div>
                          <div className="text-[11px] text-zinc-400 mt-0.5">
                            Runs automatically at your specified exact time
                            every day.
                          </div>
                        </div>
                        <ChevronDown className="h-4 w-4 text-zinc-400" />
                      </div>
                    </div>

                    {/* Exact Execution Time */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                          EXACT EXECUTION TIME
                        </span>
                        <span className="rounded-md border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#FF2A5F]">
                          02:00:00 {period}
                        </span>
                      </div>

                      <div className="grid grid-cols-4 gap-3">
                        <div className="space-y-1">
                          <label className="font-mono text-[9px] uppercase text-zinc-500">
                            HOUR (1-12)
                          </label>
                          <div className="flex items-center justify-between rounded-xl border border-[#2A1730] bg-[#0C0610] px-3 py-2 font-mono text-xs font-bold text-white">
                            <span>2</span>
                            <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="font-mono text-[9px] uppercase text-zinc-500">
                            MINUTE (0-59)
                          </label>
                          <div className="flex items-center justify-between rounded-xl border border-[#2A1730] bg-[#0C0610] px-3 py-2 font-mono text-xs font-bold text-white">
                            <span>00</span>
                            <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="font-mono text-[9px] uppercase text-zinc-500">
                            SECOND (0-59)
                          </label>
                          <div className="flex items-center justify-between rounded-xl border border-[#2A1730] bg-[#0C0610] px-3 py-2 font-mono text-xs font-bold text-white">
                            <span>00</span>
                            <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="font-mono text-[9px] uppercase text-zinc-500">
                            PERIOD
                          </label>
                          <div className="grid grid-cols-2 rounded-xl border border-[#2A1730] bg-[#0C0610] p-0.5 font-mono text-xs">
                            <button
                              type="button"
                              onClick={() => setPeriod("AM")}
                              className={`rounded-lg py-1.5 font-bold transition-all cursor-pointer ${
                                period === "AM"
                                  ? "bg-[#FF2A5F] text-white"
                                  : "text-zinc-400"
                              }`}
                            >
                              AM
                            </button>
                            <button
                              type="button"
                              onClick={() => setPeriod("PM")}
                              className={`rounded-lg py-1.5 font-bold transition-all cursor-pointer ${
                                period === "PM"
                                  ? "bg-[#FF2A5F] text-white"
                                  : "text-zinc-400"
                              }`}
                            >
                              PM
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column (5 Cols): Empty Pipeline State Card */}
                <div className="col-span-12 lg:col-span-5">
                  <div className="rounded-2xl border border-[#241329] bg-[#110915] p-5 space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF2A5F]">
                          <span className="h-2 w-2 rounded-full bg-[#FF2A5F]" />
                          <span>5-STAGE MODERNIZATION PIPELINE</span>
                        </div>
                        <div className="font-mono text-xs font-bold text-white mt-0.5">
                          acme-cloud/neural-crop-vision
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSubPage("cockpit")}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2A5F] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_0_18px_rgba(255,42,95,0.4)] cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>Run Sweep</span>
                      </button>
                    </div>

                    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#221327] bg-[#0C0610] px-6 py-12 text-center space-y-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#2A1730] bg-[#150B1B] text-zinc-400">
                        <Terminal className="h-5 w-5" />
                      </div>
                      <div className="text-sm font-bold text-white">
                        No Modernization Runs Found
                      </div>
                      <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
                        No previous AST runs recorded for this repository.
                        Trigger a sweep to execute the real 5-stage Inngest
                        pipeline.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSubPage("cockpit")}
                        className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#FF2A5F] px-5 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(255,42,95,0.45)] cursor-pointer"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>Run Pipeline Manually Once</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {subPage === "cockpit" && (
            /* =============================================================== */
            /* SUB-PAGE 3: AUTONOMOUS MODERNIZATION PIPELINE COCKPIT (IMAGE 8) */
            /* =============================================================== */
            <motion.div
              key="automations-cockpit"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* Back Link */}
              <button
                type="button"
                onClick={() => setSubPage("overview")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Automations</span>
              </button>

              {/* Top Cockpit Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#FF2A5F]">
                    <span className="h-2 w-2 rounded-full bg-[#FF2A5F]" />
                    <span>PIPELINE COCKPIT</span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    Autonomous Modernization Pipeline Cockpit
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Autonomous AST deprecation sweep, AI Agents tool-calling,
                    and Docker sandbox verification.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleManualSweep}
                  className="inline-flex items-center gap-2 rounded-full bg-[#FF2A5F] px-5 py-2.5 text-xs font-semibold text-white shadow-[0_0_24px_rgba(255,42,95,0.45)] hover:bg-[#FF2A5F]/90 transition-all cursor-pointer self-start sm:self-auto"
                >
                  {isRunningSweep ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 fill-current" />
                  )}
                  <span>Run Live Pipeline Sweep</span>
                </button>
              </div>

              {/* Green Completion Banner */}
              <div className="flex items-center justify-between rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs">
                <div className="flex items-center gap-2.5 font-medium text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span>
                    All 5 stages completed! Exit Code 0 in Cloud Micro-VM.
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    className="rounded-full bg-emerald-500 px-3.5 py-1 font-mono text-[11px] font-bold text-black hover:bg-emerald-400 transition-colors cursor-pointer"
                  >
                    Review Staged Diffs →
                  </button>
                  <X className="h-4 w-4 text-zinc-400 cursor-pointer" />
                </div>
              </div>

              {/* Target Repository Bar */}
              <div className="flex items-center justify-between rounded-2xl border border-[#241329] bg-[#110915] px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F]">
                    <Terminal className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-mono text-sm font-bold text-white">
                      acme-cloud/hyper-gateway
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-400">
                      <GitBranch className="h-3 w-3" />
                      <span>main</span>
                      <span>•</span>
                      <span>TypeScript</span>
                    </div>
                  </div>
                </div>

                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-400">
                  Modernization Verified
                </span>
              </div>

              {/* Main 2-Column Cockpit Grid (5 Cols Left Stepper + 7 Cols Right Diagnostics) */}
              <div className="grid grid-cols-12 gap-5 pt-1">
                {/* Left Column: PIPELINE EXECUTION STAGES */}
                <div className="col-span-12 lg:col-span-5 space-y-2.5">
                  <div className="px-1 font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                    PIPELINE EXECUTION STAGES
                  </div>

                  {PIPELINE_STAGES.map((stage) => {
                    const isSelected = activeStageId === stage.id;
                    return (
                      <div
                        key={stage.id}
                        onClick={() => setActiveStageId(stage.id)}
                        className={`flex items-center justify-between rounded-2xl border p-3.5 transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#FF2A5F] bg-[#1A0D20] shadow-[0_0_25px_rgba(255,42,95,0.2)]"
                            : "border-[#241329] bg-[#110915] hover:border-[#FF2A5F]/40"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                          <div>
                            <div className="font-mono text-[10px] uppercase text-zinc-500">
                              STAGE {stage.id}
                            </div>
                            <div className="text-xs font-bold text-white">
                              {stage.shortName}
                            </div>
                            <div className="text-[11px] text-zinc-400 mt-0.5">
                              {stage.desc}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 font-mono shrink-0">
                          <span className="rounded border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400">
                            DONE
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            {stage.duration}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Right Column: DEEP STAGE DIAGNOSTICS */}
                <div className="col-span-12 lg:col-span-7">
                  <div className="rounded-2xl border border-[#241329] bg-[#110915] p-5 flex flex-col justify-between space-y-5 h-full">
                    <div className="space-y-4">
                      <div>
                        <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#FF2A5F]">
                          DEEP STAGE DIAGNOSTICS
                        </div>
                        <h3 className="text-lg font-bold text-white mt-0.5">
                          Stage {currentStage.id}: {currentStage.shortName}
                        </h3>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          {currentStage.diagDesc}
                        </p>
                      </div>

                      {/* 3 Metric Boxes */}
                      <div className="grid grid-cols-3 gap-3">
                        <div className="rounded-xl border border-[#241429] bg-[#0B060E] p-3.5">
                          <div className="font-mono text-[10px] uppercase text-zinc-500">
                            STAGE DURATION
                          </div>
                          <div className="font-mono text-base font-bold text-white mt-1">
                            {currentStage.duration}
                          </div>
                        </div>

                        <div className="rounded-xl border border-[#241429] bg-[#0B060E] p-3.5">
                          <div className="font-mono text-[10px] uppercase text-zinc-500">
                            AUTO-RETRIES
                          </div>
                          <div className="font-mono text-base font-bold text-emerald-400 mt-1">
                            {currentStage.retries}
                          </div>
                        </div>

                        <div className="rounded-xl border border-[#241429] bg-[#0B060E] p-3.5">
                          <div className="font-mono text-[10px] uppercase text-zinc-500">
                            AI CONCURRENCY
                          </div>
                          <div className="font-mono text-base font-bold text-sky-400 mt-1">
                            {currentStage.concurrency}
                          </div>
                        </div>
                      </div>

                      {/* AI AGENT TOOL CALLS */}
                      <div className="space-y-2">
                        <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                          AI AGENT TOOL CALLS
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {currentStage.toolCalls.map((tc) => (
                            <span
                              key={tc}
                              className="rounded-lg border border-[#2A1730] bg-[#160C1C] px-3 py-1 font-mono text-xs text-zinc-200"
                            >
                              {tc}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* REAL-TIME INNGEST EXECUTION LOGS */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400">
                          <span className="font-bold uppercase tracking-widest">
                            &gt;_ REAL-TIME INNGEST EXECUTION LOGS
                          </span>
                          <span className="text-zinc-500">Persisted</span>
                        </div>
                        <div className="rounded-xl border border-[#221327] bg-[#08040B] p-3.5 font-mono text-xs space-y-1.5 text-zinc-300 leading-relaxed">
                          {currentStage.logs.map((logLine, idx) => (
                            <div key={idx}>{logLine}</div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Full-Width Pink CTA Button */}
                    <button
                      type="button"
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF2A5F] py-3 text-xs font-semibold text-white shadow-[0_0_24px_rgba(255,42,95,0.4)] hover:bg-[#FF2A5F]/90 transition-all cursor-pointer"
                    >
                      <span>View Synthesized Codemod Diffs</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
