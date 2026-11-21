"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  ExternalLink,
  FolderGit2,
  GitBranch,
  Lock,
  Maximize2,
  Play,
  RotateCcw,
  Save,
  Search,
  Terminal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { VirtualCursor } from "./virtual-cursor";

// ─────────────────────────────────────────────────────────────────────────────
// TYPES & SANITIZED PIPELINE DATA (veridian-labs/*)
// ─────────────────────────────────────────────────────────────────────────────
type AutomationSubPage = "overview" | "schedule" | "cockpit";
type SweepStatus = "completed" | "running";

interface StageDef {
  id: number;
  key: string;
  name: string;
  subtitle: string;
  details: string;
  // Realistic simulated execution duration (ms) in the showcase animation
  simMs: number;
  finalDurationLabel: string;
  toolCalls: string[];
  logs: string[];
}

const STAGE_DEFINITIONS: StageDef[] = [
  {
    id: 1,
    key: "step1",
    name: "Dependency Sentinel",
    subtitle: "Package manifest & semver drift audit",
    details:
      "Scans package.json and lockfile to detect drifted dependencies and breaking major changes.",
    simMs: 1200,
    finalDurationLabel: "1.45s",
    toolCalls: [
      "read_package_manifest",
      "parallel_npm_registry",
      "semver_diff_evaluator",
    ],
    logs: [
      "[DependencySentinel] Fetched live package.json (SHA: e4c8a19d) in veridian-labs/veridian-core-web.",
      "[DependencySentinel] Completed high-throughput parallel NPM audit across 57 packages.",
      "[DependencySentinel] Detected 15 outdated dependencies (9 Major/Minor, 6 Patch) & 3 OSV advisories.",
    ],
  },
  {
    id: 2,
    key: "step2",
    name: "Deep AST Archaeologist",
    subtitle: "Traversing code AST for @deprecated symbols",
    details:
      "Performs deep Babel/TypeScript AST static analysis to spot deprecated APIs and runtime risks.",
    simMs: 2100,
    finalDurationLabel: "12.96s",
    toolCalls: [
      "ast_grep_walker",
      "ts_morph_analyzer",
      "codebase_doctor_evaluator",
    ],
    logs: [
      "[ASTArchaeologist] Scanning source files across veridian-labs/veridian-core-web (84 files).",
      "[ASTArchaeologist] Flagged sync params & headers() usage in app/api/workspaces/[workspaceId]/route.ts.",
      "[ASTArchaeologist] Locked 6 AST findings into PostgreSQL & refreshed 3D topology graph.",
    ],
  },
  {
    id: 3,
    key: "step3",
    name: "AI Codemod Synthesizer",
    subtitle: "AI Agents system executing tool calls & diffs",
    details:
      "Autonomous AI Agents invoke tools to author modern replacement patches preserving business invariants.",
    simMs: 2800,
    finalDurationLabel: "30.16s",
    toolCalls: ["vertex_ai_codemod", "ast_rewrite_agent", "diff_synthesizer"],
    logs: [
      "[AICodemod] Grounding prompt with Vertex AI for TypeScript & Next.js 16 App Router.",
      "[AICodemod] Rewrote dynamic route handlers to await context.params & async cookies().",
      "[AICodemod] Generated unified verified replacement diffs for package.json & 2 route files.",
    ],
  },
  {
    id: 4,
    key: "step4",
    name: "Isolated Sandbox Verification",
    subtitle: "Isolated test & typecheck (Auto-retries 3x)",
    details:
      "Spawns isolated E2B cloud micro-VM with 3x auto-retry policy to verify compilation and tests.",
    simMs: 1700,
    finalDurationLabel: "4.98s",
    toolCalls: [
      "e2b_cloud_sandbox",
      "isolated_container_runner",
      "ast_invariant_check",
    ],
    logs: [
      "[SandboxVerify] Spawned isolated E2B cloud micro-VM (Sandbox ID: sb-98a4f2c1).",
      "[SandboxVerify] Executed tsc --noEmit & syntax tree invariant suite inside micro-VM.",
      "[SandboxVerify] Verification Gate Passed: 0 syntax or type errors detected (Exit Code 0).",
    ],
  },
  {
    id: 5,
    key: "step5",
    name: "Autonomous PR Generation",
    subtitle: "Branch creation & verified GitHub PR synthesis",
    details:
      "Pushes verified modernization branch to GitHub and formats complete PR summary with test receipts.",
    simMs: 1150,
    finalDurationLabel: "2.03s",
    toolCalls: [
      "github_git_refs_api",
      "github_pull_request_api",
      "repo_health_updater",
    ],
    logs: [
      "[PRGenerator] Created branch 'graft/modernize-veridian-core-web-4892' (Base SHA: 38c9a128).",
      "[PRGenerator] Formatted PR 'chore(modernize): upgrade 15 deps & async route handlers' with receipts.",
      "[PRGenerator] Autonomous modernization sweep completed cleanly in 2.03s.",
    ],
  },
];

const CONNECTED_REPOS = [
  {
    id: "veridian-core-web",
    name: "veridian-core-web",
    fullName: "veridian-labs/veridian-core-web",
    branch: "main",
    lang: "TypeScript",
    health: 76,
    scanEnabled: true,
  },
  {
    id: "nova-edge-gateway",
    name: "nova-edge-gateway",
    fullName: "veridian-labs/nova-edge-gateway",
    branch: "main",
    lang: "TypeScript",
    health: 89,
    scanEnabled: true,
  },
  {
    id: "prism-billing-api",
    name: "prism-billing-api",
    fullName: "veridian-labs/prism-billing-api",
    branch: "main",
    lang: "TypeScript",
    health: 90,
    scanEnabled: true,
  },
  {
    id: "helios-ledger-v4",
    name: "helios-ledger-v4",
    fullName: "veridian-labs/helios-ledger-v4",
    branch: "main",
    lang: "TypeScript",
    health: 93,
    scanEnabled: true,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT (Pure Non-Interactive Autonomous Animation)
// ─────────────────────────────────────────────────────────────────────────────
export function AutomationsPipelineShowcase() {
  // DOM Refs for pixel-accurate cursor targeting & container scrolling
  const containerRef = React.useRef<HTMLDivElement>(null);
  const viewportScrollRef = React.useRef<HTMLDivElement>(null);

  // Overview refs
  const repo1ConfigureBtnRef = React.useRef<HTMLButtonElement>(null);
  const overviewMaximizeBtnRef = React.useRef<HTMLButtonElement>(null);
  const overviewStage3Ref = React.useRef<HTMLDivElement>(null);

  // Schedule refs
  const scheduleBackBtnRef = React.useRef<HTMLButtonElement>(null);
  const schedulePmBtnRef = React.useRef<HTMLButtonElement>(null);
  const scheduleAmBtnRef = React.useRef<HTMLButtonElement>(null);
  const scheduleSaveBtnRef = React.useRef<HTMLButtonElement>(null);

  // Cockpit refs
  const cockpitBackBtnRef = React.useRef<HTMLButtonElement>(null);
  const cockpitRunSweepBtnRef = React.useRef<HTMLButtonElement>(null);
  const cockpitStageRefs = React.useRef<Record<number, HTMLDivElement | null>>(
    {},
  );
  const cockpitDiagnosticsRef = React.useRef<HTMLDivElement>(null);
  const cockpitLogsRef = React.useRef<HTMLDivElement>(null);

  // Sub-page & Repository State
  const [subPage, setSubPage] = React.useState<AutomationSubPage>("overview");
  const [selectedRepoId, setSelectedRepoId] =
    React.useState<string>("veridian-core-web");

  // Schedule Page State
  const [policyActive, setPolicyActive] = React.useState(true);
  const [amPm, setAmPm] = React.useState<"AM" | "PM">("AM");
  const [saveToast, setSaveToast] = React.useState(false);

  // Pipeline Execution State (Shared across Overview card & Cockpit page)
  const [sweepStatus, setSweepStatus] =
    React.useState<SweepStatus>("completed");
  const [runningStage, setRunningStage] = React.useState<number>(5);
  const [selectedStageId, setSelectedStageId] = React.useState<number>(5);
  const [activeStageElapsed, setActiveStageElapsed] = React.useState<number>(0);
  const [streamedLogCount, setStreamedLogCount] = React.useState<number>(3);
  const [streamedToolCount, setStreamedToolCount] = React.useState<number>(3);
  const [showCompletionBanner, setShowCompletionBanner] =
    React.useState<boolean>(true);
  const [completedStageDurations, setCompletedStageDurations] = React.useState<
    Record<number, string>
  >({
    1: "1.45s",
    2: "12.96s",
    3: "30.16s",
    4: "4.98s",
    5: "2.03s",
  });

  // Calibrated Virtual Cursor State
  const [cursorPos, setCursorPos] = React.useState({ x: 64, y: 48 });
  const [isClicking, setIsClicking] = React.useState(false);
  const [cursorLabel, setCursorLabel] = React.useState<string | undefined>(
    undefined,
  );

  // Live 100ms ticking stage timer while sweep is RUNNING (exact AutomationsPipelineView behavior)
  const stageStartTimeRef = React.useRef<number>(Date.now());
  React.useEffect(() => {
    if (sweepStatus !== "running") {
      setActiveStageElapsed(0);
      return;
    }
    stageStartTimeRef.current = Date.now();
    setActiveStageElapsed(0);

    const timer = setInterval(() => {
      const elapsed = (Date.now() - stageStartTimeRef.current) / 1000;
      setActiveStageElapsed(Number(elapsed.toFixed(1)));
    }, 100);
    return () => clearInterval(timer);
  }, [sweepStatus, runningStage]);

  // Exact DOM measurement relative to containerRef
  const measureAndMove = React.useCallback(
    (
      el: HTMLElement | null | undefined,
      offsetX = 0.5,
      offsetY = 0.5,
      label?: string,
    ) => {
      const container = containerRef.current;
      if (!container || !el) return false;
      const cRect = container.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      if (
        cRect.width === 0 ||
        cRect.height === 0 ||
        eRect.width === 0 ||
        eRect.height === 0
      ) {
        return false;
      }

      const x =
        ((eRect.left + eRect.width * offsetX - cRect.left) / cRect.width) * 100;
      const y =
        ((eRect.top + eRect.height * offsetY - cRect.top) / cRect.height) * 100;

      setCursorPos({
        x: Math.max(2, Math.min(97, x)),
        y: Math.max(2, Math.min(97, y)),
      });
      setCursorLabel(label);
      return true;
    },
    [],
  );

  // ───────────────────────────────────────────────────────────────────────────
  // MASTER FIXED CHOREOGRAPHY LOOP:
  // Main Page -> Scheduler -> Save -> Back to Main -> Pipeline Cockpit ->
  // Live 5-Stage Sweep (One-by-One Timed) -> Complete -> Inspect -> Repeat
  // ───────────────────────────────────────────────────────────────────────────
  React.useEffect(() => {
    let cancelled = false;
    const rafIds: number[] = [];

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        setTimeout(() => resolve(), ms);
      });

    const nextTwoFrames = () =>
      new Promise<void>((resolve) => {
        rafIds.push(
          requestAnimationFrame(() => {
            if (cancelled) return resolve();
            rafIds.push(requestAnimationFrame(() => resolve()));
          }),
        );
      });

    const triggerClick = async () => {
      if (cancelled) return;
      setIsClicking(true);
      await sleep(220);
      if (!cancelled) setIsClicking(false);
    };

    const smoothScrollViewport = (targetTop: number, durationMs = 750) =>
      new Promise<void>((resolve) => {
        const vp = viewportScrollRef.current;
        if (!vp || cancelled) {
          resolve();
          return;
        }
        const startTop = vp.scrollTop;
        const maxScroll = Math.max(0, vp.scrollHeight - vp.clientHeight);
        const clamped = Math.max(0, Math.min(maxScroll, targetTop));
        const delta = clamped - startTop;
        if (Math.abs(delta) < 2) {
          resolve();
          return;
        }
        const start = performance.now();
        const step = (now: number) => {
          if (cancelled) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - start) / durationMs);
          const eased =
            t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          vp.scrollTop = startTop + delta * eased;
          if (t < 1) {
            rafIds.push(requestAnimationFrame(step));
          } else {
            resolve();
          }
        };
        rafIds.push(requestAnimationFrame(step));
      });

    // Scrolls viewport so targetEl is cleanly visible BEFORE measuring & pointing cursor
    const pointAt = async (
      targetEl: HTMLElement | null | undefined,
      options?: {
        offsetX?: number;
        offsetY?: number;
        label?: string;
        ensureVisible?: boolean;
      },
    ) => {
      if (cancelled || !targetEl) return false;
      const vp = viewportScrollRef.current;
      if (vp && options?.ensureVisible !== false) {
        const vpRect = vp.getBoundingClientRect();
        const elRect = targetEl.getBoundingClientRect();
        const isAbove = elRect.top < vpRect.top + 16;
        const isBelow = elRect.bottom > vpRect.bottom - 16;
        if (isAbove || isBelow) {
          const desiredTop =
            vp.scrollTop +
            (elRect.top - vpRect.top) -
            Math.max(20, (vpRect.height - elRect.height) * 0.42);
          await smoothScrollViewport(desiredTop, 650);
        }
      }
      if (cancelled) return false;
      await nextTwoFrames();
      if (cancelled) return false;
      return measureAndMove(
        targetEl,
        options?.offsetX ?? 0.5,
        options?.offsetY ?? 0.5,
        options?.label,
      );
    };

    const runLoop = async () => {
      while (!cancelled) {
        // ═══════════════════════════════════════════════════════════════════
        // STEP 1: MAIN PAGE (AutomationsMainView)
        // ═══════════════════════════════════════════════════════════════════
        setSubPage("overview");
        setSelectedRepoId("veridian-core-web");
        setPolicyActive(true);
        setAmPm("AM");
        setSaveToast(false);
        setSweepStatus("completed");
        setRunningStage(5);
        setSelectedStageId(5);
        setStreamedLogCount(3);
        setStreamedToolCount(3);
        setShowCompletionBanner(true);
        setCompletedStageDurations({
          1: "1.45s",
          2: "12.96s",
          3: "30.16s",
          4: "4.98s",
          5: "2.03s",
        });
        setCursorLabel(undefined);

        await sleep(500);
        if (cancelled) break;
        if (viewportScrollRef.current) viewportScrollRef.current.scrollTop = 0;
        await nextTwoFrames();
        if (cancelled) break;

        // Briefly inspect Stage 3 in right PipelineStagesCard
        await pointAt(overviewStage3Ref.current, {
          offsetX: 0.48,
          offsetY: 0.5,
          label: "Inspecting AI Codemod Stage",
        });
        await sleep(650);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setSelectedStageId(3);
        await sleep(750);
        if (cancelled) break;

        // Move to "Configure Schedule ->" on veridian-core-web & click
        await pointAt(repo1ConfigureBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Configuring Schedule Policy",
        });
        await sleep(650);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setCursorLabel(undefined);
        setSubPage("schedule");

        await sleep(460);
        if (cancelled) break;
        if (viewportScrollRef.current) viewportScrollRef.current.scrollTop = 0;
        await nextTwoFrames();
        if (cancelled) break;

        // ═══════════════════════════════════════════════════════════════════
        // STEP 2: SCHEDULER PAGE (AutomationsScheduleView)
        // ═══════════════════════════════════════════════════════════════════
        // Scroll down & toggle PM then back to AM to demonstrate exact timing
        await pointAt(schedulePmBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Adjusting Execution Window",
        });
        await sleep(650);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setAmPm("PM");
        await sleep(650);
        if (cancelled) break;

        await pointAt(scheduleAmBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Locking 02:00:00 AM Sweep",
        });
        await sleep(550);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setAmPm("AM");
        await sleep(450);
        if (cancelled) break;

        // Scroll up to click "Save Policy"
        await pointAt(scheduleSaveBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Saving Nightly Policy",
        });
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setSaveToast(true);
        await sleep(950);
        if (cancelled) break;
        setSaveToast(false);

        // Click "<- Back to Automations" to return to Main Page
        await pointAt(scheduleBackBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Returning to Automations",
        });
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setCursorLabel(undefined);
        setSubPage("overview");

        await sleep(460);
        if (cancelled) break;
        if (viewportScrollRef.current) viewportScrollRef.current.scrollTop = 0;
        await nextTwoFrames();
        if (cancelled) break;

        // ═══════════════════════════════════════════════════════════════════
        // STEP 3: BACK ON MAIN PAGE -> OPEN FULLSCREEN PIPELINE PAGE
        // ═══════════════════════════════════════════════════════════════════
        await pointAt(overviewMaximizeBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Opening Full Pipeline Cockpit",
        });
        await sleep(700);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setCursorLabel(undefined);
        setSubPage("cockpit");

        await sleep(460);
        if (cancelled) break;
        if (viewportScrollRef.current) viewportScrollRef.current.scrollTop = 0;
        await nextTwoFrames();
        if (cancelled) break;

        // ═══════════════════════════════════════════════════════════════════
        // STEP 4: PIPELINE COCKPIT -> RUN LIVE SWEEP -> 5 STAGES ONE BY ONE
        // ═══════════════════════════════════════════════════════════════════
        await pointAt(cockpitRunSweepBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Triggering 5-Stage Inngest Sweep",
        });
        await sleep(700);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;

        // Kick off live sweep: reset durations, hide banner, start at Stage 1
        setShowCompletionBanner(false);
        setCompletedStageDurations({});
        setSweepStatus("running");
        setRunningStage(1);
        setSelectedStageId(1);
        setStreamedLogCount(1);
        setStreamedToolCount(1);

        // Scroll slightly down so both 5-Stage Stepper & Deep Diagnostics are centered in view
        await smoothScrollViewport(135, 700);
        if (cancelled) break;

        // Execute Stages 1 -> 5 sequentially with realistic relative timing & live logs
        for (const stage of STAGE_DEFINITIONS) {
          if (cancelled) break;
          setRunningStage(stage.id);
          setSelectedStageId(stage.id);
          setStreamedToolCount(1);
          setStreamedLogCount(1);

          // Rest cursor cleanly near the running stage / live diagnostics while waiting
          await pointAt(cockpitStageRefs.current[stage.id], {
            offsetX: 0.85,
            offsetY: 0.5,
            label: `Stage ${stage.id}: ${stage.name}...`,
            ensureVisible: true,
          });
          if (cancelled) break;

          // Progressive tool call & log line arrivals proportional to stage duration
          const stepDelay = Math.floor(stage.simMs / 3);
          await sleep(stepDelay);
          if (cancelled) break;
          setStreamedToolCount(2);
          setStreamedLogCount(2);

          await sleep(stepDelay);
          if (cancelled) break;
          setStreamedToolCount(3);
          setStreamedLogCount(3);

          await sleep(Math.max(250, stage.simMs - stepDelay * 2));
          if (cancelled) break;

          // Record completed stage duration badge
          setCompletedStageDurations((prev) => ({
            ...prev,
            [stage.id]: stage.finalDurationLabel,
          }));
        }
        if (cancelled) break;

        // Mark entire 5-stage pipeline completed & show green Exit Code 0 banner!
        setSweepStatus("completed");
        setRunningStage(5);
        setSelectedStageId(5);
        setShowCompletionBanner(true);
        setCursorLabel("Exit Code 0 — Pipeline Verified");
        await sleep(950);
        if (cancelled) break;

        // Scroll to top to reveal the green "All 5 stages completed!" toast banner
        await smoothScrollViewport(0, 750);
        if (cancelled) break;
        await sleep(800);
        if (cancelled) break;

        // Click Stage 3 (AI Codemod Synthesizer) to inspect its persisted logs
        await pointAt(cockpitStageRefs.current[3], {
          offsetX: 0.45,
          offsetY: 0.5,
          label: "Inspecting AI Codemod Logs",
        });
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setSelectedStageId(3);
        await sleep(950);
        if (cancelled) break;

        // Scroll back to top and click "<- Back to Automations" to repeat smoothly
        await pointAt(cockpitBackBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Returning to Automations",
        });
        await sleep(650);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        await sleep(300);
      }
    };

    runLoop();

    return () => {
      cancelled = true;
      rafIds.forEach(cancelAnimationFrame);
    };
  }, [measureAndMove]);

  const selectedRepo =
    CONNECTED_REPOS.find((r) => r.id === selectedRepoId) || CONNECTED_REPOS[0];
  const selectedStageDef =
    STAGE_DEFINITIONS.find((s) => s.id === selectedStageId) ||
    STAGE_DEFINITIONS[0];

  const isJobRunning = sweepStatus === "running";
  const formattedTime = `02:00:00 ${amPm}`;

  // Determine which logs & tools to display for the currently selected stage
  const visibleTools =
    isJobRunning && selectedStageId === runningStage
      ? selectedStageDef.toolCalls.slice(0, streamedToolCount)
      : selectedStageDef.toolCalls;
  const visibleLogs =
    isJobRunning && selectedStageId === runningStage
      ? selectedStageDef.logs.slice(0, streamedLogCount)
      : selectedStageDef.logs;

  // Reusable 1:1 PipelineStagesCard (used in right column of Main & Schedule pages)
  const renderPipelineStagesCard = (withOverviewRefs: boolean) => (
    <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-3.5 shadow-2xl space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border/60">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
            <span className="text-[9.5px] font-mono uppercase tracking-wider font-bold text-emerald-400 truncate">
              Pipeline Verified
            </span>
          </div>
          <p className="text-[11px] font-bold text-foreground font-mono truncate">
            {selectedRepo.fullName}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            ref={withOverviewRefs ? overviewMaximizeBtnRef : undefined}
            type="button"
            className="p-1.5 rounded-lg border border-border/70 bg-secondary/60 text-muted-foreground"
            title="Open Full Pipeline Page"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-crimson bg-crimson text-white text-[10.5px] font-bold shadow-crimson-glow whitespace-nowrap">
            <Play className="h-3 w-3 fill-current" />
            <span>Run Sweep</span>
          </div>
        </div>
      </div>

      {/* Completion Toast Strip */}
      <div className="rounded-xl p-2.5 text-[10px] font-mono flex items-center justify-between gap-2 border border-emerald-500/40 bg-emerald-950/40 text-emerald-300">
        <div className="flex items-center gap-1.5 min-w-0">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">
            All 5 stages completed! Exit Code 0...
          </span>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-white font-bold text-[9.5px] shrink-0 whitespace-nowrap">
          Review Diffs →
        </span>
      </div>

      {/* 5 Compact Stages List */}
      <div className="space-y-1.5">
        {STAGE_DEFINITIONS.map((stage) => {
          const isSelected = selectedStageId === stage.id;
          return (
            <div
              key={stage.id}
              ref={
                withOverviewRefs && stage.id === 3
                  ? overviewStage3Ref
                  : undefined
              }
              className={cn(
                "rounded-xl border p-2 transition-all flex items-center justify-between gap-2",
                isSelected
                  ? "border-crimson/70 bg-crimson/15 shadow-crimson-glow"
                  : "border-border/70 bg-secondary/40",
              )}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-6 w-6 rounded-lg border border-emerald-500/40 bg-emerald-950/40 text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <h5 className="text-[11px] font-bold text-foreground font-mono truncate">
                    {stage.name}
                  </h5>
                  <p className="text-[9.5px] text-muted-foreground truncate">
                    {stage.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[9.5px] font-mono text-muted-foreground">
                  {stage.finalDurationLabel}
                </span>
                <span className="text-[8.5px] font-mono uppercase px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  DONE
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mini Stage Detail Inspector */}
      <div className="rounded-xl border border-border/70 bg-secondary/40 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Cpu className="h-3 w-3 text-crimson shrink-0" />
            <span className="text-[10.5px] font-mono font-bold text-foreground truncate">
              Stage {selectedStageDef.id}: {selectedStageDef.name}
            </span>
          </div>
          <span className="text-[9.5px] font-mono text-emerald-400 font-bold shrink-0">
            VERIFIED
          </span>
        </div>

        <div className="flex flex-wrap gap-1">
          {selectedStageDef.toolCalls.map((tc) => (
            <span
              key={tc}
              className="px-1.5 py-0.5 rounded border border-border/70 bg-card/75 text-[9px] font-mono text-foreground"
            >
              {tc}
            </span>
          ))}
        </div>

        <div className="p-2 rounded-lg border border-border/70 bg-background/80 text-[9.5px] font-mono text-zinc-300 space-y-1">
          {selectedStageDef.logs.slice(0, 2).map((line, i) => (
            <div key={i} className="truncate">
              {line}
            </div>
          ))}
        </div>

        <div className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-border/70 bg-card/75 text-[10px] font-mono font-bold text-muted-foreground">
          <span>View Fullscreen Pipeline Page</span>
          <Maximize2 className="h-3 w-3 text-crimson" />
        </div>
      </div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="relative mx-auto w-full rounded-2xl border border-[#26142A] bg-[#09050C] shadow-[0_30px_100px_rgba(0,0,0,0.95)] overflow-hidden text-left font-sans select-none flex flex-col h-[580px] pointer-events-none"
    >
      {/* Ambient Radial Aura */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-crimson-aura opacity-80" />

      {/* Calibrated Autonomous Virtual Cursor */}
      <div className="pointer-events-none absolute inset-0 z-50">
        <VirtualCursor
          x={cursorPos.x}
          y={cursorPos.y}
          isClicking={isClicking}
          visible={true}
          label={cursorLabel}
          color="#FF2A5F"
        />
      </div>

      {/* Main Scrollable Viewport (Natural scrolling — never zoomed out) */}
      <div
        ref={viewportScrollRef}
        className="relative z-10 flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 scrollbar-thin"
      >
        <AnimatePresence mode="wait">
          {subPage === "overview" && (
            /* ═══════════════════════════════════════════════════════════════ */
            /* SUB-PAGE 1: MAIN AUTOMATIONS PAGE (Exact AutomationsMainView)   */
            /* ═══════════════════════════════════════════════════════════════ */
            <motion.div
              key="automations-overview"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
              {/* Page Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-crimson shadow-crimson-glow shrink-0" />
                    <span className="text-[10px] font-mono uppercase tracking-wider text-crimson">
                      Modernization Engine
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-foreground font-mono">
                    Autonomous Modernization Pipelines
                  </h2>
                  <p className="text-[11px] text-muted-foreground font-sans">
                    Continuous dependency sentinels, AST archaeological scans,
                    and verified GitHub resurrection PRs.
                  </p>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/70 bg-card/75 backdrop-blur-md text-[10.5px] font-mono font-bold text-muted-foreground shadow-sm shrink-0">
                  <Clock className="h-3.5 w-3.5 text-crimson" />
                  <span>Configure Schedule &amp; Timings</span>
                </div>
              </div>

              {/* 2-Column Body: Connected Repos (7) + PipelineStagesCard (5) */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-7 space-y-2.5 min-w-0">
                  <div className="relative w-full">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <div className="w-full h-9 rounded-xl border border-border/80 bg-card/75 backdrop-blur-md pl-9 pr-3 text-[11px] text-muted-foreground flex items-center truncate">
                      Filter connected repositories by name, owner, or
                      language...
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {CONNECTED_REPOS.map((repo, idx) => {
                      const isSelected = repo.id === selectedRepoId;
                      return (
                        <div
                          key={repo.id}
                          className={cn(
                            "rounded-2xl border p-3.5 transition-all flex items-center justify-between gap-2.5 backdrop-blur-xl",
                            isSelected
                              ? "border-crimson/60 bg-card/90 shadow-crimson-glow"
                              : "border-border/70 bg-card/75",
                          )}
                        >
                          <div className="space-y-2 min-w-0">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={cn(
                                  "h-8 w-8 rounded-xl border flex items-center justify-center shrink-0",
                                  isSelected
                                    ? "border-crimson/60 bg-crimson/20 text-crimson"
                                    : "border-border/70 bg-secondary/60 text-muted-foreground",
                                )}
                              >
                                <FolderGit2 className="h-4 w-4" />
                              </div>

                              <div className="min-w-0">
                                <h3 className="text-xs font-bold text-foreground font-mono truncate">
                                  {repo.name}
                                </h3>
                                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-mono">
                                  <span className="inline-flex items-center gap-0.5">
                                    <GitBranch className="h-2.5 w-2.5" />
                                    {repo.branch}
                                  </span>
                                  <span>•</span>
                                  <span>{repo.lang}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-[9.5px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                                ARMED &amp; ACTIVE
                              </span>
                              <span className="text-[9.5px] font-mono text-muted-foreground px-2 py-0.5 rounded-md border border-border/60 bg-secondary/50">
                                Health: {repo.health}%
                              </span>
                            </div>
                          </div>

                          <button
                            ref={idx === 0 ? repo1ConfigureBtnRef : undefined}
                            type="button"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border/70 bg-secondary/60 text-[10.5px] font-mono font-bold text-muted-foreground shadow-sm shrink-0 whitespace-nowrap"
                          >
                            <Clock className="h-3 w-3 text-crimson" />
                            <span>Configure Schedule</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Right: Sticky 5-Stage Pipeline Card */}
                <div className="md:col-span-5 min-w-0">
                  {renderPipelineStagesCard(true)}
                </div>
              </div>
            </motion.div>
          )}

          {subPage === "schedule" && (
            /* ═══════════════════════════════════════════════════════════════ */
            /* SUB-PAGE 2: SCHEDULER PAGE (Exact AutomationsScheduleView)      */
            /* ═══════════════════════════════════════════════════════════════ */
            <motion.div
              key="automations-schedule"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
              {/* Top Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
                <div className="space-y-1">
                  <button
                    ref={scheduleBackBtnRef}
                    type="button"
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground mb-1"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Automations</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-crimson shadow-crimson-glow" />
                    <span className="text-[10px] font-mono uppercase tracking-wider text-crimson">
                      Scheduling &amp; Timing Settings
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-foreground font-mono">
                    Automated Modernization Policy
                  </h2>
                  <p className="text-[11px] text-muted-foreground font-sans">
                    Configure precise execution timing, custom intervals, and
                    recurring AST sweeps.
                  </p>
                </div>

                <button
                  ref={scheduleSaveBtnRef}
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-crimson bg-crimson px-3.5 py-2 text-[11px] font-bold text-white shadow-crimson-glow shrink-0"
                >
                  {saveToast ? (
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

              {/* Save Toast Feedback */}
              <AnimatePresence>
                {saveToast && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-950/25 text-[11px] font-mono text-emerald-300 flex items-center gap-2 overflow-hidden"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>
                      Policy &amp; exact execution timing successfully saved to
                      database!
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 2-Column Layout: Policy Form (7) + PipelineStagesCard (5) */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-7 space-y-4 min-w-0">
                  {/* Target Repository Card */}
                  <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-4 shadow-xl space-y-2.5">
                    <div className="flex items-center justify-between pb-2 border-b border-border/60">
                      <span className="text-[11px] font-bold text-foreground uppercase tracking-wider font-mono">
                        Target Repository
                      </span>
                      <span className="text-[10.5px] font-mono text-muted-foreground">
                        4 connected
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-border/80 bg-secondary/50 px-3.5 py-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FolderGit2 className="h-4 w-4 text-crimson shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-foreground font-mono truncate">
                            {selectedRepo.name}
                          </div>
                          <div className="text-[10px] text-muted-foreground font-mono truncate">
                            {selectedRepo.fullName}
                          </div>
                        </div>
                      </div>
                      <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                    </div>
                  </div>

                  {/* Execution Policy Card */}
                  <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-4 shadow-xl space-y-4">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/60">
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-foreground font-mono">
                          Modernization Execution Policy
                        </h3>
                        <p className="text-[10.5px] text-muted-foreground truncate">
                          Control automatic trigger cadence for AST sweeps.
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10.5px] font-mono text-muted-foreground">
                          Automations Active
                        </span>
                        <div
                          className={cn(
                            "relative inline-flex h-5 w-9 rounded-full transition-colors",
                            policyActive ? "bg-crimson" : "bg-neutral-800",
                          )}
                        >
                          <span
                            className={cn(
                              "inline-block h-4 w-4 mt-0.5 rounded-full bg-white shadow transition-transform",
                              policyActive
                                ? "translate-x-4"
                                : "translate-x-0.5",
                            )}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Scan Frequency */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground block">
                        Scan Frequency &amp; Recurrence Mode
                      </span>
                      <div className="flex items-center justify-between rounded-xl border border-border/80 bg-secondary/50 px-3.5 py-2.5">
                        <div>
                          <div className="text-xs font-bold text-foreground">
                            Everyday (Daily Sweep)
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            Runs automatically at your specified exact time
                            every day.
                          </div>
                        </div>
                        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                      </div>
                    </div>

                    {/* Exact Execution Time */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground">
                          Exact Execution Time
                        </span>
                        <span className="text-[10.5px] font-mono font-bold text-crimson px-2 py-0.5 rounded-md border border-crimson/30 bg-crimson/10">
                          {formattedTime}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl border border-border/60 bg-secondary/40 space-y-2.5">
                        <div className="grid grid-cols-4 gap-2 items-end">
                          <div className="space-y-1">
                            <span className="text-[9px] font-mono text-muted-foreground uppercase">
                              Hour (1-12)
                            </span>
                            <div className="h-9 rounded-lg border border-border/80 bg-card/75 flex items-center justify-center font-mono text-xs text-foreground">
                              2
                            </div>
                          </div>
                          <div className="space-y-1">
                            <span className="text-[9px] font-mono text-muted-foreground uppercase">
                              Minute
                            </span>
                            <div className="h-9 rounded-lg border border-border/80 bg-card/75 flex items-center justify-center font-mono text-xs text-foreground">
                              0
                            </div>
                          </div>
                          <div className="space-y-1">
                            <span className="text-[9px] font-mono text-muted-foreground uppercase">
                              Second
                            </span>
                            <div className="h-9 rounded-lg border border-border/80 bg-card/75 flex items-center justify-center font-mono text-xs text-foreground">
                              0
                            </div>
                          </div>
                          <div className="space-y-1">
                            <span className="text-[9px] font-mono text-muted-foreground uppercase">
                              Period
                            </span>
                            <div className="grid grid-cols-2 gap-1 h-9 p-1 rounded-lg border border-border/80 bg-card/75">
                              <button
                                ref={scheduleAmBtnRef}
                                type="button"
                                className={cn(
                                  "rounded font-mono text-[10.5px] font-bold transition-all",
                                  amPm === "AM"
                                    ? "bg-crimson text-white shadow-sm"
                                    : "text-muted-foreground",
                                )}
                              >
                                AM
                              </button>
                              <button
                                ref={schedulePmBtnRef}
                                type="button"
                                className={cn(
                                  "rounded font-mono text-[10.5px] font-bold transition-all",
                                  amPm === "PM"
                                    ? "bg-crimson text-white shadow-sm"
                                    : "text-muted-foreground",
                                )}
                              >
                                PM
                              </button>
                            </div>
                          </div>
                        </div>
                        <p className="text-[10px] text-muted-foreground font-sans">
                          Exact execution precision down to seconds.
                        </p>
                      </div>
                    </div>

                    {/* Next Calculated Run */}
                    <div className="p-3 rounded-xl border border-border/60 bg-secondary/40 flex items-center justify-between text-[11px] font-mono">
                      <span className="text-muted-foreground">
                        Next Calculated Run:
                      </span>
                      <span className="text-emerald-400 font-bold">
                        Everyday at {formattedTime}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Sticky PipelineStagesCard */}
                <div className="md:col-span-5 min-w-0">
                  {renderPipelineStagesCard(false)}
                </div>
              </div>
            </motion.div>
          )}

          {subPage === "cockpit" && (
            /* ═══════════════════════════════════════════════════════════════ */
            /* SUB-PAGE 3: FULL PIPELINE COCKPIT (Exact AutomationsPipelineView)*/
            /* ═══════════════════════════════════════════════════════════════ */
            <motion.div
              key="automations-cockpit"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
                <div className="space-y-1">
                  <button
                    ref={cockpitBackBtnRef}
                    type="button"
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground mb-1"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Automations</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-crimson shadow-crimson-glow" />
                    <span className="text-[10px] font-mono uppercase tracking-wider text-crimson">
                      Pipeline Cockpit
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-foreground font-mono">
                    Autonomous Modernization Pipeline Cockpit
                  </h2>
                  <p className="text-[11px] text-muted-foreground font-sans">
                    Autonomous AST deprecation sweep, AI Agents tool calling,
                    and Docker sandbox verification.
                  </p>
                </div>

                <button
                  ref={cockpitRunSweepBtnRef}
                  type="button"
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl border border-crimson bg-crimson px-3.5 py-2 text-[11px] font-bold text-white shadow-crimson-glow shrink-0 transition-opacity",
                    isJobRunning && "opacity-75",
                  )}
                >
                  {isJobRunning ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5 animate-spin" />
                      <span>Sweeping Pipeline...</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Run Live Pipeline Sweep</span>
                    </>
                  )}
                </button>
              </div>

              {/* Completion Toast Banner (Appears when all 5 stages finish) */}
              <AnimatePresence>
                {showCompletionBanner && !isJobRunning && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="rounded-2xl p-3 text-[11px] font-mono flex items-center justify-between gap-2.5 border border-emerald-500/40 bg-emerald-950/40 text-emerald-300 shadow-[0_0_20px_rgba(16,185,129,0.2)] overflow-hidden"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      <span className="font-semibold truncate">
                        All 5 stages completed! Exit Code 0 in Cloud Micro-VM.
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-bold text-[10.5px] shrink-0 whitespace-nowrap">
                      Review Staged Diffs →
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Repository Identity Bar */}
              <div className="p-3.5 rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl flex flex-wrap items-center justify-between gap-3 shadow-xl">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-9 w-9 rounded-xl border border-crimson/40 bg-crimson/15 text-crimson flex items-center justify-center shrink-0">
                    <FolderGit2 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-foreground font-mono truncate">
                      {selectedRepo.fullName}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground font-mono">
                      <span className="inline-flex items-center gap-1">
                        <GitBranch className="h-3 w-3" />
                        {selectedRepo.branch}
                      </span>
                      <span>•</span>
                      <span>{selectedRepo.lang}</span>
                    </div>
                  </div>
                </div>

                <span
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[10.5px] font-mono font-bold border shrink-0",
                    isJobRunning
                      ? "bg-crimson/20 text-crimson border-crimson/40 animate-pulse"
                      : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
                  )}
                >
                  {isJobRunning
                    ? "Inngest Pipeline Executing"
                    : "Modernization Verified"}
                </span>
              </div>

              {/* 2-Column Cockpit: 5 Execution Stages (5) + Deep Diagnostics (7) */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                {/* Left: 5 Pipeline Execution Stages */}
                <div className="md:col-span-5 space-y-2.5 min-w-0">
                  <span className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-muted-foreground block">
                    Pipeline Execution Stages
                  </span>

                  {STAGE_DEFINITIONS.map((stage) => {
                    const isSelected = selectedStageId === stage.id;
                    const isStageActive =
                      isJobRunning && runningStage === stage.id;
                    const isStageCompleted =
                      !isJobRunning ||
                      (isJobRunning && runningStage > stage.id);
                    const isLocked = isJobRunning && runningStage < stage.id;
                    const durationText = completedStageDurations[stage.id];

                    return (
                      <div
                        key={stage.id}
                        ref={(el) => {
                          cockpitStageRefs.current[stage.id] = el;
                        }}
                        className={cn(
                          "rounded-2xl border p-3 transition-all flex items-center justify-between gap-2.5",
                          isLocked
                            ? "opacity-40 border-border/40 bg-secondary/20"
                            : isSelected
                              ? "border-crimson/70 bg-crimson/15 shadow-crimson-glow"
                              : "border-border/70 bg-card/75",
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={cn(
                              "h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 text-xs font-mono font-bold",
                              isStageActive
                                ? "border-crimson bg-crimson/20 text-crimson animate-pulse"
                                : isStageCompleted
                                  ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-400"
                                  : "border-border/60 bg-secondary/30 text-muted-foreground",
                            )}
                          >
                            {isStageActive ? (
                              <RotateCcw className="h-3.5 w-3.5 animate-spin" />
                            ) : isStageCompleted ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Lock className="h-3 w-3" />
                            )}
                          </div>

                          <div className="min-w-0">
                            <span className="text-[9px] font-mono text-muted-foreground uppercase block">
                              Stage {stage.id}
                            </span>
                            <h4 className="text-[11.5px] font-bold text-foreground font-mono truncate">
                              {stage.name}
                            </h4>
                            <p className="text-[10px] text-muted-foreground truncate">
                              {stage.subtitle}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span
                            className={cn(
                              "text-[8.5px] font-mono uppercase px-1.5 py-0.5 rounded-full",
                              isStageActive
                                ? "bg-crimson/20 text-crimson border border-crimson/40 font-bold"
                                : isStageCompleted
                                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                  : "bg-secondary text-muted-foreground",
                            )}
                          >
                            {isStageActive
                              ? "RUNNING"
                              : isStageCompleted
                                ? "DONE"
                                : "PENDING"}
                          </span>

                          {isStageActive ? (
                            <span className="text-[9.5px] font-mono font-bold text-crimson animate-pulse">
                              {activeStageElapsed.toFixed(1)}s
                            </span>
                          ) : isStageCompleted && durationText ? (
                            <span className="text-[9.5px] font-mono text-muted-foreground">
                              {durationText}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Right: Deep Stage Diagnostics */}
                <div
                  ref={cockpitDiagnosticsRef}
                  className="md:col-span-7 min-w-0"
                >
                  <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-4 shadow-2xl space-y-4">
                    <div className="space-y-1 border-b border-border/60 pb-3">
                      <span className="text-[9.5px] font-mono uppercase tracking-wider text-crimson font-bold">
                        Deep Stage Diagnostics
                      </span>
                      <h3 className="text-sm sm:text-base font-black text-foreground font-mono">
                        Stage {selectedStageDef.id}: {selectedStageDef.name}
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        {selectedStageDef.details}
                      </p>
                    </div>

                    {/* 3 Metrics Tiles */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl border border-border/60 bg-secondary/50 p-2.5 space-y-0.5 min-w-0">
                        <span className="text-[9px] font-mono text-muted-foreground uppercase block truncate">
                          Stage Duration
                        </span>
                        <p className="text-xs sm:text-sm font-bold text-foreground font-mono truncate">
                          {isJobRunning && selectedStageId === runningStage
                            ? `${activeStageElapsed.toFixed(1)}s...`
                            : completedStageDurations[selectedStageDef.id] ||
                              "—"}
                        </p>
                      </div>

                      <div className="rounded-xl border border-border/60 bg-secondary/50 p-2.5 space-y-0.5 min-w-0">
                        <span className="text-[9px] font-mono text-muted-foreground uppercase block truncate">
                          Auto-Retries
                        </span>
                        <p className="text-xs sm:text-sm font-bold text-emerald-400 font-mono truncate">
                          0 / 3 (Healthy)
                        </p>
                      </div>

                      <div className="rounded-xl border border-border/60 bg-secondary/50 p-2.5 space-y-0.5 min-w-0">
                        <span className="text-[9px] font-mono text-muted-foreground uppercase block truncate">
                          AI Concurrency
                        </span>
                        <p className="text-xs sm:text-sm font-bold text-sky-400 font-mono truncate">
                          Limit 5
                        </p>
                      </div>
                    </div>

                    {/* AI Agent Tool Calls */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground block">
                        AI Agent Tool Calls
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {visibleTools.map((tool) => (
                          <motion.span
                            key={tool}
                            initial={{ opacity: 0, scale: 0.92 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="px-2 py-0.5 rounded-lg border border-border/70 bg-card/75 text-[10.5px] font-mono text-foreground shadow-sm"
                          >
                            {tool}
                          </motion.span>
                        ))}
                      </div>
                    </div>

                    {/* Real-Time Inngest Execution Logs */}
                    <div ref={cockpitLogsRef} className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <Terminal className="h-3 w-3 text-crimson" />
                          <span>Real-Time Inngest Execution Logs</span>
                        </span>
                        <span
                          className={cn(
                            "text-[9.5px] font-mono",
                            isJobRunning
                              ? "text-crimson animate-pulse font-bold"
                              : "text-muted-foreground/70",
                          )}
                        >
                          {isJobRunning ? "Streaming..." : "Persisted"}
                        </span>
                      </div>

                      <div className="p-3 rounded-xl border border-border/70 bg-background/80 text-[10.5px] font-mono text-foreground space-y-1.5 min-h-[108px]">
                        {visibleLogs.map((log, i) => (
                          <motion.div
                            key={`${selectedStageDef.id}-${i}`}
                            initial={{ opacity: 0, x: -4 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="flex items-start gap-1.5"
                          >
                            <span className="text-crimson shrink-0">{">"}</span>
                            <span className="leading-relaxed">{log}</span>
                          </motion.div>
                        ))}
                      </div>
                    </div>

                    {/* Full-Width Crimson CTA */}
                    <div className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-crimson bg-crimson text-white text-[11px] font-bold shadow-crimson-glow">
                      <span>View Synthesized Codemod Diffs</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </div>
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
