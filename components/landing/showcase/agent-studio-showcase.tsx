"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  LayoutGrid,
  GitBranch,
  FolderGit2,
  Clock,
  Cpu,
  ShieldAlert,
  Search,
  Plus,
  FileCode,
  Network,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  Bell,
  User,
  SlidersHorizontal,
  LogOut,
  Sparkles,
  MessageSquare,
  PanelRightClose,
  Copy,
  Check,
  Loader2,
  GitPullRequest,
} from "lucide-react";
import { VirtualCursor } from "./virtual-cursor";

type StudioPhase =
  | "welcome"
  | "typing_prompt"
  | "thinking_closed"
  | "thinking_expanded"
  | "streaming_ast"
  | "streaming_blast_ready"
  | "viewing_blast";

export function AgentStudioShowcase() {
  const [userInteracting, setUserInteracting] = React.useState(false);
  const userTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const chatScrollRef = React.useRef<HTMLDivElement | null>(null);

  const fullPrompt =
    "Perform a deep AST deprecation audit across our connected repositories. Check for Next.js 16 and React 19 breaking changes.";

  const [phase, setPhase] = React.useState<StudioPhase>("welcome");
  const [typedPrompt, setTypedPrompt] = React.useState("");
  const [thinkingSec, setThinkingSec] = React.useState(1);
  const [isAccordionOpen, setIsAccordionOpen] = React.useState(false);
  const [visibleTools, setVisibleTools] = React.useState(0);
  const [toolsCompleted, setToolsCompleted] = React.useState(false);

  // Streaming progress for Tab 1 (AST Deprecations: 0 to 5 blocks) & Tab 2 availability
  const [astStreamStep, setAstStreamStep] = React.useState(0);
  const [showBlastTab, setShowBlastTab] = React.useState(false);
  const [blastStreaming, setBlastStreaming] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<"ast" | "blast">("ast");
  const [copiedBlock, setCopiedBlock] = React.useState<string | null>(null);

  // Virtual Cursor State
  const [cursorPos, setCursorPos] = React.useState<{ x: number; y: number }>({
    x: 52,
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
    setTimeout(() => setIsClicking(false), 260);
  };

  // Smooth auto-scroll helper for the center chat viewport
  const scrollToPosition = (top: number) => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({ top, behavior: "smooth" });
    }
  };

  // Master Autonomous Demonstration Loop
  React.useEffect(() => {
    if (userInteracting) return;

    const timers: NodeJS.Timeout[] = [];
    const intervals: NodeJS.Timeout[] = [];

    if (phase === "welcome") {
      setTypedPrompt("");
      setThinkingSec(1);
      setIsAccordionOpen(false);
      setVisibleTools(0);
      setToolsCompleted(false);
      setAstStreamStep(0);
      setShowBlastTab(false);
      setBlastStreaming(false);
      setActiveTab("ast");

      // 1. Move cursor to the prompt textarea
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 42, y: 55 });
          setCursorLabel("Focusing prompt input");
        }, 900),
      );

      // 2. Click inside textarea & start typing
      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setPhase("typing_prompt");
          });
        }, 1800),
      );
    } else if (phase === "typing_prompt") {
      let charIndex = 0;
      setCursorLabel("Typing AST audit instruction...");

      const typeInterval = setInterval(() => {
        charIndex += 4;
        if (charIndex >= fullPrompt.length) {
          setTypedPrompt(fullPrompt);
          clearInterval(typeInterval);

          // Move cursor to pink send button
          timers.push(
            setTimeout(() => {
              setCursorPos({ x: 67.8, y: 60.5 });
              setCursorLabel("Dispatching to Swarm");
            }, 350),
          );

          // Click send button
          timers.push(
            setTimeout(() => {
              triggerClick(() => {
                setTypedPrompt("");
                setCursorLabel(undefined);
                setPhase("thinking_closed");
              });
            }, 1050),
          );
        } else {
          setTypedPrompt(fullPrompt.slice(0, charIndex));
        }
      }, 28);

      intervals.push(typeInterval);
    } else if (phase === "thinking_closed") {
      // Increment thinking seconds: 01s -> 04s
      const secInterval = setInterval(() => {
        setThinkingSec((prev) => (prev < 8 ? prev + 1 : prev));
      }, 450);
      intervals.push(secInterval);

      // Move cursor to "Thinking... (0Xs)" accordion toggle
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 31.5, y: 24.5 });
          setCursorLabel("Expanding live tool calls");
        }, 1100),
      );

      // Click accordion to reveal streaming tools
      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setIsAccordionOpen(true);
            setPhase("thinking_expanded");
          });
        }, 1900),
      );
    } else if (phase === "thinking_expanded") {
      const secInterval = setInterval(() => {
        setThinkingSec((prev) => (prev < 12 ? prev + 1 : prev));
      }, 450);
      intervals.push(secInterval);

      // Stream the 4 tool call rows sequentially while blue icons spin as loaders
      timers.push(setTimeout(() => setVisibleTools(1), 250));
      timers.push(setTimeout(() => setVisibleTools(2), 850));
      timers.push(setTimeout(() => setVisibleTools(3), 1450));
      timers.push(setTimeout(() => setVisibleTools(4), 2050));

      // First sub-agent tab (AST Deprecations) spawns and starts streaming
      timers.push(
        setTimeout(() => {
          setCursorLabel("Streaming AST Audit...");
          setCursorPos({ x: 34, y: 42 });
          setPhase("streaming_ast");
        }, 2700),
      );
    } else if (phase === "streaming_ast") {
      // Stream report sections progressively while blue tool loaders keep spinning until complete
      timers.push(
        setTimeout(() => {
          setAstStreamStep(1); // Header + Executive Summary Table
        }, 200),
      );

      timers.push(
        setTimeout(() => {
          setAstStreamStep(2); // Modernization Readiness Overview
          scrollToPosition(140);
        }, 1100),
      );

      timers.push(
        setTimeout(() => {
          setAstStreamStep(3); // Execution Order Tree
          // Spawn 2nd sub-agent tab while 2nd sub-agent streams in background
          setShowBlastTab(true);
          setBlastStreaming(true);
          scrollToPosition(320);
        }, 2100),
      );

      timers.push(
        setTimeout(() => {
          setAstStreamStep(4); // Finding 1 + Code Diff
          scrollToPosition(540);
        }, 3200),
      );

      // Complete all streaming: blue spinning loaders lock into finished blue Network icons
      timers.push(
        setTimeout(() => {
          setToolsCompleted(true);
          setBlastStreaming(false);
          setCursorLabel(undefined);
          scrollToPosition(0);
          setPhase("streaming_blast_ready");
        }, 4600),
      );
    } else if (phase === "streaming_blast_ready") {
      // Move cursor to the newly finished "Dependency Blast Radius" tab pill
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 42.5, y: 39.5 });
          setCursorLabel("Inspecting Blast Radius Tab");
        }, 900),
      );

      // Click "Dependency Blast Radius" tab
      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setActiveTab("blast");
            setPhase("viewing_blast");
          });
        }, 1900),
      );
    } else if (phase === "viewing_blast") {
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 48, y: 58 });
          setCursorLabel("Reviewing 14 Caller Invariants");
          scrollToPosition(180);
        }, 1200),
      );

      // Switch back to AST Deprecations tab briefly or restart loop
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 89, y: 18 });
          setCursorLabel("Starting New Session");
        }, 4200),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            scrollToPosition(0);
            setPhase("welcome");
          });
        }, 5200),
      );
    }

    return () => {
      timers.forEach(clearTimeout);
      intervals.forEach(clearInterval);
    };
  }, [phase, userInteracting]);

  const handleCopy = (id: string, text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedBlock(id);
    setTimeout(() => setCopiedBlock(null), 1500);
  };

  const recentSessions = [
    {
      id: "s1",
      title: "Perform a deep AST de...",
      active: phase !== "welcome" && phase !== "typing_prompt",
    },
    {
      id: "s2",
      title: "Trace auth-options bla...",
      active: false,
    },
    {
      id: "s3",
      title: "Synthesize Next.js 16 m...",
      active: false,
    },
  ];

  const toolCallsList = [
    {
      id: 1,
      type: "blue" as const,
      text: "Loaded 4 connected repositories for selection.",
    },
    {
      id: 2,
      type: "pink" as const,
      text: "AST audit identified deprecated patterns across core modules.",
    },
    {
      id: 3,
      type: "blue" as const,
      text: "Traced dependency graph and blast radius for index.ts.",
    },
    {
      id: 4,
      type: "pink" as const,
      text: "Architecture verified: 76% Health Score. 30 nodes mapped.",
    },
  ];

  const isChatActive = phase !== "welcome" && phase !== "typing_prompt";

  return (
    <div
      onMouseMove={handleUserActivity}
      onClick={handleUserActivity}
      className="relative mx-auto w-full max-w-[1400px] rounded-2xl border border-[#261429] bg-[#0B060E] shadow-[0_30px_100px_rgba(0,0,0,0.95)] overflow-hidden text-left font-sans select-none"
    >
      {/* Subtle Ambient Top-Center Glow */}
      <div className="pointer-events-none absolute -top-28 left-1/2 h-[360px] w-[720px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/[0.08] blur-[130px]" />

      {/* Autonomous Virtual Cursor */}
      <VirtualCursor
        x={cursorPos.x}
        y={cursorPos.y}
        isClicking={isClicking}
        visible={!userInteracting}
        label={cursorLabel}
      />

      {/* ================================================================= */}
      {/* FULL HERO APPLICATION GRID (LEFT SIDEBAR + MAIN + RIGHT SESSIONS) */}
      {/* ================================================================= */}
      <div className="grid grid-cols-12 min-h-[720px] bg-[#0B060E]">
        {/* ── COLUMN 1: LEFT WORKSPACE & MANAGE SIDEBAR (2 Cols) ── */}
        <aside className="hidden md:flex md:col-span-2 flex-col justify-between border-r border-[#1F1124] bg-[#0E0712] p-3.5">
          <div className="space-y-6">
            {/* Brand Logo Header */}
            <div className="flex items-center gap-2.5 px-1.5 pt-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF2A5F] to-[#9E143B] shadow-[0_0_20px_rgba(255,42,95,0.4)]">
                <Bot className="h-4 w-4 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-1 text-xs font-bold tracking-wider text-white">
                  <span>GRAFT</span>
                  <span className="text-[#FF2A5F]">AI</span>
                </div>
                <div className="text-[10px] font-mono text-zinc-500">
                  Modernization Ops
                </div>
              </div>
            </div>

            {/* WORKSPACE Nav Group */}
            <div className="space-y-1.5">
              <div className="px-2 text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-500">
                WORKSPACE
              </div>
              <nav className="space-y-1 text-xs">
                <div className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-zinc-400 hover:text-white transition-colors cursor-pointer">
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>Dashboard</span>
                </div>

                {/* Active Item: Agent Studio */}
                <div className="flex items-center gap-2.5 rounded-xl border border-[#FF2A5F]/40 bg-gradient-to-r from-[#FF2A5F]/20 to-[#FF2A5F]/5 px-3 py-2 font-semibold text-white shadow-[0_0_20px_rgba(255,42,95,0.15)] cursor-pointer">
                  <Bot className="h-3.5 w-3.5 text-[#FF2A5F]" />
                  <span>Agent Studio</span>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-zinc-400 hover:text-white transition-colors cursor-pointer">
                  <GitBranch className="h-3.5 w-3.5" />
                  <span>Connect Repos</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-zinc-400 hover:text-white transition-colors cursor-pointer">
                  <FolderGit2 className="h-3.5 w-3.5" />
                  <span>Codebase Map</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-zinc-400 hover:text-white transition-colors cursor-pointer">
                  <Clock className="h-3.5 w-3.5" />
                  <span>Nightly Automations</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-zinc-400 hover:text-white transition-colors cursor-pointer">
                  <Cpu className="h-3.5 w-3.5" />
                  <span>Migration Studio</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-zinc-400 hover:text-white transition-colors cursor-pointer">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  <span>Security Watch</span>
                </div>
              </nav>
            </div>

            {/* MANAGE Nav Group */}
            <div className="space-y-1.5 pt-2">
              <div className="px-2 text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-500">
                MANAGE
              </div>
              <nav className="space-y-1 text-xs">
                <div className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-zinc-400 hover:text-white transition-colors cursor-pointer">
                  <User className="h-3.5 w-3.5" />
                  <span>Profile</span>
                </div>
                <div className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-zinc-400 hover:text-white transition-colors cursor-pointer">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Settings</span>
                </div>
              </nav>
            </div>
          </div>

          {/* Bottom User Profile Pill */}
          <div className="flex items-center justify-between rounded-xl border border-[#231328] bg-[#130A18] p-2.5">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 text-xs font-bold text-black">
                A
              </div>
              <div className="overflow-hidden">
                <div className="truncate text-xs font-semibold text-white">
                  Alex Rivera
                </div>
                <div className="truncate text-[10px] text-zinc-500">
                  alex@acme-cloud.io
                </div>
              </div>
            </div>
            <LogOut className="h-3.5 w-3.5 shrink-0 text-zinc-500 hover:text-zinc-300 cursor-pointer" />
          </div>
        </aside>

        {/* ── COLUMNS 2 & 3 WRAPPER: TOP NAVBAR + (CENTER CHAT & RIGHT SESSIONS) ── */}
        <div className="col-span-12 md:col-span-10 flex flex-col bg-[#0B060E]">
          {/* TOP GLOBAL NAVBAR */}
          <header className="flex h-14 items-center justify-between border-b border-[#1F1124] bg-[#0E0712]/90 px-5">
            {/* Global Search Input */}
            <div className="flex w-full max-w-md items-center justify-between rounded-xl border border-[#241429] bg-[#130B18] px-3 py-1.5 text-xs text-zinc-400">
              <div className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 text-zinc-500" />
                <span>Search repositories, flagged symbols, PRs...</span>
              </div>
              <kbd className="rounded border border-[#2E1A36] bg-[#1B1022] px-1.5 py-0.5 text-[10px] font-mono text-zinc-400">
                ⌘K
              </kbd>
            </div>

            {/* Right Status & Action Pills */}
            <div className="flex items-center gap-3">
              {/* Notification Bell with Badge */}
              <div className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#241429] bg-[#140B19] text-zinc-300 cursor-pointer">
                <Bell className="h-3.5 w-3.5" />
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#FF2A5F] text-[9px] font-bold text-white">
                  5
                </span>
              </div>

              {/* 4 Repos Connected Green Pill */}
              <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
                <GitBranch className="h-3 w-3" />
                <span>4 Repos Connected</span>
              </div>

              {/* + Connect Repo Button */}
              <button
                type="button"
                onClick={() => setPhase("welcome")}
                className="flex items-center gap-1.5 rounded-full bg-[#FF2A5F] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_0_20px_rgba(255,42,95,0.4)] hover:bg-[#FF2A5F]/90 transition-all cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Connect Repo</span>
              </button>

              {/* Avatar Initial Circle */}
              <div className="flex h-7 w-7 items-center justify-center rounded-full border border-[#2E1A36] bg-[#190E20] text-xs font-bold text-white">
                A
              </div>
            </div>
          </header>

          {/* LOWER WORKSPACE BODY: CENTER STUDIO (9 Cols) + RIGHT SESSIONS (3 Cols) */}
          <div className="grid grid-cols-12 flex-1 min-h-[664px]">
            {/* ── CENTER AGENT STUDIO PANE ── */}
            <div className="col-span-12 lg:col-span-9 flex flex-col justify-between border-r border-[#1F1124] bg-[#0B060E] relative">
              {!isChatActive ? (
                /* ========================================================= */
                /* STATE A: INITIAL WELCOME HERO VIEW (MATCHES IMAGE 1)      */
                /* ========================================================= */
                <div className="flex flex-1 flex-col items-center justify-center px-6 py-10">
                  <div className="w-full max-w-2xl text-center space-y-5">
                    {/* Top Pill */}
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-3.5 py-1 text-xs font-medium text-[#FF2A5F]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Autonomous Modernization Swarm</span>
                    </div>

                    {/* Hero Title */}
                    <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
                      What codebase are we modernizing
                      <br />
                      today?
                    </h2>

                    {/* Subtitle */}
                    <p className="mx-auto max-w-lg text-xs sm:text-sm text-zinc-400 leading-relaxed">
                      Orchestrate AST auditors, dependency blast radius tracers,
                      and automated PR synthesizers with in-chat intelligence.
                    </p>

                    {/* Center Prompt Box */}
                    <div className="mt-6 rounded-2xl border border-[#2A1730] bg-[#120A17]/95 p-4 text-left shadow-[0_12px_40px_rgba(0,0,0,0.6)] focus-within:border-[#FF2A5F]/50 transition-colors">
                      <textarea
                        readOnly
                        rows={2}
                        value={typedPrompt}
                        placeholder="Ask anything to audit AST deprecations, trace dependencies, or modernize repos..."
                        className="w-full resize-none bg-transparent text-xs sm:text-sm text-white placeholder-zinc-500 outline-none leading-relaxed"
                      />
                      <div className="mt-3 flex items-center justify-between pt-2">
                        <span className="font-mono text-[11px] text-zinc-500">
                          Press Enter to dispatch • Shift + Enter for newline
                        </span>
                        <button
                          type="button"
                          onClick={() => setPhase("thinking_closed")}
                          className={`flex h-8 w-8 items-center justify-center rounded-full transition-all cursor-pointer ${
                            typedPrompt.length > 0
                              ? "bg-[#FF2A5F] text-white shadow-[0_0_15px_rgba(255,42,95,0.6)]"
                              : "bg-[#FF2A5F]/40 text-white/70"
                          }`}
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* 4 Starter Action Cards (2x2 Grid) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-left">
                      <div
                        onClick={() => setPhase("thinking_closed")}
                        className="rounded-2xl border border-[#241429] bg-[#120A17]/70 p-3.5 hover:border-[#FF2A5F]/40 transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold text-white">
                          <FileCode className="h-3.5 w-3.5 text-[#FF2A5F]" />
                          <span>Audit Deprecated AST Syntax</span>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-zinc-400">
                          Scan Next.js 16 & React 19 breaking changes across...
                        </p>
                      </div>

                      <div
                        onClick={() => setPhase("thinking_closed")}
                        className="rounded-2xl border border-[#241429] bg-[#120A17]/70 p-3.5 hover:border-[#FF2A5F]/40 transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold text-white">
                          <Network className="h-3.5 w-3.5 text-[#FF2A5F]" />
                          <span>Trace Dependency Blast Radius</span>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-zinc-400">
                          Map caller-callee chains & circular references for
                          core...
                        </p>
                      </div>

                      <div
                        onClick={() => setPhase("thinking_closed")}
                        className="rounded-2xl border border-[#241429] bg-[#120A17]/70 p-3.5 hover:border-[#FF2A5F]/40 transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold text-white">
                          <GitPullRequest className="h-3.5 w-3.5 text-[#FF2A5F]" />
                          <span>Synthesize Migration PR Patch</span>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-zinc-400">
                          Generate zero-regression code diffs & dependency...
                        </p>
                      </div>

                      <div
                        onClick={() => setPhase("thinking_closed")}
                        className="rounded-2xl border border-[#241429] bg-[#120A17]/70 p-3.5 hover:border-[#FF2A5F]/40 transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold text-white">
                          <Clock className="h-3.5 w-3.5 text-[#FF2A5F]" />
                          <span>Trigger Nightly Autonomous Sweep</span>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-zinc-400">
                          Awaken 5-stage modernization pipeline across...
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* ========================================================= */
                /* STATE B: ACTIVE STREAMING SESSION (VIDEO_2 + IMAGES 2, 3) */
                /* ========================================================= */
                <>
                  <div
                    ref={chatScrollRef}
                    className="flex-1 overflow-y-auto px-6 sm:px-10 pt-6 pb-28 space-y-5 max-h-[560px] scroll-smooth"
                  >
                    {/* User Prompt Bubble (Top Right) */}
                    <div className="flex justify-end">
                      <div className="max-w-xl rounded-2xl border border-[#FF2A5F]/40 bg-[#180C1E] px-5 py-3.5 text-xs sm:text-sm text-white shadow-[0_0_30px_rgba(255,42,95,0.12)] leading-relaxed">
                        {fullPrompt}
                      </div>
                    </div>

                    {/* Assistant Thinking Accordion + Tool Calls + Report */}
                    <div className="space-y-4">
                      {/* Clickable Thinking Header */}
                      <button
                        type="button"
                        onClick={() => setIsAccordionOpen((o) => !o)}
                        className="inline-flex items-center gap-2 text-xs font-mono cursor-pointer select-none"
                      >
                        <span
                          className={
                            !toolsCompleted
                              ? "text-[#FF2A5F] font-semibold animate-pulse"
                              : "text-zinc-400 font-medium"
                          }
                        >
                          {!toolsCompleted
                            ? `Thinking... (${
                                thinkingSec < 10
                                  ? `0${thinkingSec}`
                                  : thinkingSec
                              }s)`
                            : "Thought for 108s"}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 text-zinc-400 transition-transform ${
                            isAccordionOpen ? "rotate-0" : "-rotate-90"
                          }`}
                        />
                      </button>

                      {/* Expanded 4 Tool Call Rows (2 Blue Spinners -> Network Icons + 2 Pink AST Icons) */}
                      <AnimatePresence>
                        {isAccordionOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-2.5 pl-1 overflow-hidden"
                          >
                            {toolCallsList
                              .slice(0, visibleTools)
                              .map((tool) => (
                                <motion.div
                                  key={tool.id}
                                  initial={{ opacity: 0, x: -6 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  className="flex items-center gap-3 text-xs text-zinc-300"
                                >
                                  {tool.type === "blue" ? (
                                    !toolsCompleted ? (
                                      /* Blue Rotating Loader while Streaming */
                                      <Loader2 className="h-4 w-4 shrink-0 text-sky-400 animate-spin" />
                                    ) : (
                                      /* Finished Blue Network Icon once Streaming Completes */
                                      <Network className="h-4 w-4 shrink-0 text-sky-400" />
                                    )
                                  ) : (
                                    /* Pink FileCode AST Icon */
                                    <FileCode className="h-4 w-4 shrink-0 text-[#FF2A5F]" />
                                  )}
                                  <span>{tool.text}</span>
                                </motion.div>
                              ))}
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Sub-Agent Tab Pills (AST Deprecations spawns first, Dependency Blast Radius spawns second) */}
                      {astStreamStep >= 1 && (
                        <div className="flex flex-wrap items-center gap-2.5 pt-1">
                          <button
                            type="button"
                            onClick={() => setActiveTab("ast")}
                            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                              activeTab === "ast"
                                ? "bg-[#FF2A5F] text-white shadow-[0_0_20px_rgba(255,42,95,0.45)]"
                                : "border border-[#2A1832] bg-[#140B1A] text-zinc-400 hover:text-white"
                            }`}
                          >
                            <FileCode className="h-3.5 w-3.5" />
                            <span>AST Deprecations</span>
                          </button>

                          <AnimatePresence>
                            {showBlastTab && (
                              <motion.button
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                type="button"
                                onClick={() => setActiveTab("blast")}
                                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                                  activeTab === "blast"
                                    ? "bg-[#FF2A5F] text-white shadow-[0_0_20px_rgba(255,42,95,0.45)]"
                                    : "border border-[#2A1832] bg-[#140B1A] text-zinc-400 hover:text-white"
                                }`}
                              >
                                {blastStreaming ? (
                                  <Loader2 className="h-3.5 w-3.5 text-sky-400 animate-spin" />
                                ) : (
                                  <Network className="h-3.5 w-3.5" />
                                )}
                                <span>Dependency Blast Radius</span>
                              </motion.button>
                            )}
                          </AnimatePresence>
                        </div>
                      )}

                      {/* ================================================= */}
                      {/* TAB 1 CONTENT: AST DEPRECATION AUDIT REPORT       */}
                      {/* ================================================= */}
                      {activeTab === "ast" && astStreamStep >= 1 && (
                        <div className="space-y-5 pt-1 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                          {/* Block 1: Report Title & Executive Summary Table */}
                          <motion.div
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="space-y-3"
                          >
                            <h3 className="text-base sm:text-lg font-bold text-white">
                              AST Deprecation Audit Report
                            </h3>
                            <div className="space-y-1 text-xs">
                              <div>
                                <span className="font-bold text-white">
                                  Target Repository:{" "}
                                </span>
                                <code className="rounded border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 px-2 py-0.5 font-mono text-[#FF2A5F]">
                                  acme-cloud/hyper-gateway
                                </code>
                              </div>
                              <div>
                                <span className="font-bold text-white">
                                  Target Environments:{" "}
                                </span>
                                <span className="text-zinc-300">
                                  Next.js 15/16, React 19, Node.js 22 LTS
                                </span>
                              </div>
                              <div>
                                <span className="font-bold text-white">
                                  Audit Scope:{" "}
                                </span>
                                <span className="text-zinc-300">
                                  Full Syntax Tree (AST Pattern Matching &
                                  Static Analysis)
                                </span>
                              </div>
                            </div>

                            <div className="border-t border-[#221327] pt-3">
                              <h4 className="text-sm font-bold text-white mb-2.5">
                                1. Executive Summary
                              </h4>
                              <div className="overflow-x-auto rounded-xl border border-[#241429] bg-[#110915]">
                                <table className="w-full text-left font-mono text-[11px]">
                                  <thead>
                                    <tr className="border-b border-[#241429] text-zinc-400 uppercase">
                                      <th className="py-2.5 px-3">
                                        TOTAL SOURCE FILES
                                      </th>
                                      <th className="py-2.5 px-3">
                                        AST NODES SCANNED
                                      </th>
                                      <th className="py-2.5 px-3">
                                        DEPRECATED PATTERNS
                                      </th>
                                      <th className="py-2.5 px-3">
                                        CRITICAL BLOCKERS
                                      </th>
                                      <th className="py-2.5 px-3">WARNINGS</th>
                                      <th className="py-2.5 px-3">INFO</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    <tr className="text-white font-bold text-xs">
                                      <td className="py-2.5 px-3">84</td>
                                      <td className="py-2.5 px-3">~42,600</td>
                                      <td className="py-2.5 px-3">18</td>
                                      <td className="py-2.5 px-3">5</td>
                                      <td className="py-2.5 px-3">9</td>
                                      <td className="py-2.5 px-3">4</td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </motion.div>

                          {/* Block 2: Modernization Readiness Overview */}
                          {astStreamStep >= 2 && (
                            <motion.div
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="space-y-1.5"
                            >
                              <div className="text-xs font-bold text-white">
                                Modernization Readiness Overview
                              </div>
                              <p className="text-xs text-zinc-400 leading-relaxed">
                                The codebase currently relies on React 18
                                paradigms, Next.js 14 synchronous
                                request-context APIs, and legacy Node.js module
                                semantics. Upgrading to{" "}
                                <span className="text-white font-semibold">
                                  Next.js 15/16
                                </span>{" "}
                                and{" "}
                                <span className="text-white font-semibold">
                                  React 19
                                </span>{" "}
                                introduces breaking runtime and compilation
                                errors if dynamic request handlers (
                                <code className="text-[#FF2A5F]">params</code>,{" "}
                                <code className="text-[#FF2A5F]">cookies</code>)
                                and{" "}
                                <code className="text-[#FF2A5F]">
                                  forwardRef
                                </code>{" "}
                                wrappers are not migrated to async contracts and
                                direct property definitions.
                              </p>
                            </motion.div>
                          )}

                          {/* Block 3: 2. Modernization Execution Order */}
                          {astStreamStep >= 3 && (
                            <motion.div
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="space-y-2 border-t border-[#221327] pt-3"
                            >
                              <h4 className="text-sm font-bold text-white">
                                2. Modernization Execution Order
                              </h4>
                              <div className="rounded-xl border border-[#241429] bg-[#0D0711] overflow-hidden">
                                <div className="flex items-center justify-between border-b border-[#1F1124] bg-[#130A18] px-3.5 py-1.5 font-mono text-[11px] text-zinc-400">
                                  <span>&gt;_ CODE</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopy(
                                        "exec-order",
                                        "[Phase 1: Critical Runtime Blockers]",
                                      )
                                    }
                                    className="flex items-center gap-1 hover:text-white cursor-pointer"
                                  >
                                    {copiedBlock === "exec-order" ? (
                                      <Check className="h-3 w-3 text-emerald-400" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                    <span>Copy</span>
                                  </button>
                                </div>
                                <pre className="p-3.5 font-mono text-[11px] text-zinc-300 overflow-x-auto leading-relaxed">
                                  {`[Phase 1: Critical Runtime Blockers]
 ├── 1.1 Convert Synchronous Request Contexts (params, searchParams, headers, cookies) to Async Await (Next.js 16)
 └── 1.2 Replace Deprecated Node.js CJS Buffer() Constructor with Buffer.from() / Buffer.alloc()

[Phase 2: React 19 Core Syntax Modernization]
 ├── 2.1 Strip React.forwardRef Wrappers & Promote ref to Standard Prop
 ├── 2.2 Migrate useFormState (react-dom) -> useActionState (react)
 └── 2.3 Convert <Context.Provider> -> <Context>

[Phase 3: Route Handlers & Data Fetching Alignment]
 ├── 3.1 Explicitly Opt-In Cached GET Route Handlers (export const dynamic = "force-static")
 └── 3.2 Leverage node: Prefix for Core Built-in Module Imports`}
                                </pre>
                              </div>
                            </motion.div>
                          )}

                          {/* Block 4: 3. Detailed AST Deprecation Findings + Diff */}
                          {astStreamStep >= 4 && (
                            <motion.div
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="space-y-3 border-t border-[#221327] pt-3"
                            >
                              <h4 className="text-sm font-bold text-white">
                                3. Detailed AST Deprecation Findings
                              </h4>
                              <div className="text-xs font-bold text-white">
                                Finding 1: Synchronous Page / Dynamic Route
                                Parameters
                              </div>
                              <ul className="list-disc pl-5 space-y-1 text-xs text-zinc-300">
                                <li>
                                  <span className="font-semibold text-white">
                                    File:{" "}
                                  </span>
                                  <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF2A5F]">
                                    app/dashboard/[workspaceId]/gateway/[routeId]/page.tsx:14:28
                                  </code>
                                </li>
                                <li>
                                  <span className="font-semibold text-white">
                                    Deprecated Symbol:{" "}
                                  </span>
                                  <code className="rounded bg-[#1B1021] px-1.5 py-0.5 font-mono text-[11px] text-[#FF2A5F]">
                                    {
                                      "PageProps.params: { workspaceId: string; routeId: string }"
                                    }
                                  </code>
                                </li>
                                <li>
                                  <span className="font-semibold text-white">
                                    Modern Replacement:{" "}
                                  </span>
                                  <code className="rounded bg-[#1B1021] px-1.5 py-0.5 font-mono text-[11px] text-emerald-400">
                                    {
                                      "PageProps.params: Promise<{ workspaceId: string; routeId: string }>"
                                    }
                                  </code>
                                </li>
                                <li>
                                  <span className="font-semibold text-white">
                                    Severity:{" "}
                                  </span>
                                  <span className="rounded bg-red-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-red-400">
                                    CRITICAL
                                  </span>
                                </li>
                                <li>
                                  <span className="font-semibold text-white">
                                    AST Pattern:{" "}
                                  </span>
                                  <code className="rounded bg-[#1B1021] px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                                    ExportDefaultDeclaration[declaration.params]
                                  </code>
                                </li>
                                <li>
                                  <span className="font-semibold text-white">
                                    Description:{" "}
                                  </span>
                                  In Next.js 16,{" "}
                                  <code className="text-[#FF2A5F]">params</code>{" "}
                                  and{" "}
                                  <code className="text-[#FF2A5F]">
                                    searchParams
                                  </code>{" "}
                                  in server components, layouts, and route
                                  handlers are delivered asynchronously.
                                  Synchronously destructuring{" "}
                                  <code className="text-[#FF2A5F]">params</code>{" "}
                                  throws a runtime hydration mismatch /
                                  invariant error.
                                </li>
                              </ul>

                              {/* Code Diff Box */}
                              <div className="rounded-xl border border-[#241429] bg-[#0D0711] overflow-hidden">
                                <div className="flex items-center justify-between border-b border-[#1F1124] bg-[#130A18] px-3.5 py-1.5 font-mono text-[11px] text-zinc-400">
                                  <span>&gt;_ diff</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopy(
                                        "diff-1",
                                        "+ const { workspaceId, routeId } = await params;",
                                      )
                                    }
                                    className="flex items-center gap-1 hover:text-white cursor-pointer"
                                  >
                                    <Copy className="h-3 w-3" />
                                    <span>Copy</span>
                                  </button>
                                </div>
                                <div className="p-3.5 font-mono text-[11px] space-y-1 overflow-x-auto">
                                  <div className="text-red-400 bg-red-500/10 px-2 py-0.5 rounded">
                                    - export default async function
                                    GatewayRoutePage({"{"} params {"}"}: {"{"}{" "}
                                    params: {"{"} workspaceId: string; routeId:
                                    string {"}"} {"}"}) {"{"}
                                  </div>
                                  <div className="text-red-400 bg-red-500/10 px-2 py-0.5 rounded">
                                    - &nbsp;&nbsp;const {"{"} workspaceId,
                                    routeId {"}"} = params;
                                  </div>
                                  <div className="text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-semibold">
                                    + export default async function
                                    GatewayRoutePage({"{"} params {"}"}: {"{"}{" "}
                                    params: Promise&lt;{"{"} workspaceId:
                                    string; routeId: string {"}"}&gt; {"}"}){" "}
                                    {"{"}
                                  </div>
                                  <div className="text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-semibold">
                                    + &nbsp;&nbsp;const {"{"} workspaceId,
                                    routeId {"}"} = await params;
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </div>
                      )}

                      {/* ================================================= */}
                      {/* TAB 2 CONTENT: DEPENDENCY BLAST RADIUS REPORT     */}
                      {/* ================================================= */}
                      {activeTab === "blast" && (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="space-y-4 pt-1 text-xs sm:text-sm text-zinc-300 leading-relaxed"
                        >
                          <div className="flex items-center justify-between">
                            <h3 className="text-base sm:text-lg font-bold text-white">
                              Dependency Blast Radius & Call-Graph Trace
                            </h3>
                            <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-0.5 font-mono text-[11px] text-sky-400">
                              14 Upstream Callers Mapped
                            </span>
                          </div>

                          <div className="overflow-x-auto rounded-xl border border-[#241429] bg-[#110915]">
                            <table className="w-full text-left font-mono text-[11px]">
                              <thead>
                                <tr className="border-b border-[#241429] text-zinc-400 uppercase">
                                  <th className="py-2.5 px-3">ENTRY SYMBOL</th>
                                  <th className="py-2.5 px-3">
                                    UPSTREAM CALLERS
                                  </th>
                                  <th className="py-2.5 px-3">
                                    CIRCULAR CHAINS
                                  </th>
                                  <th className="py-2.5 px-3">BLAST RISK</th>
                                  <th className="py-2.5 px-3">
                                    SANDBOX VERDICT
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                <tr className="text-white font-bold text-xs">
                                  <td className="py-2.5 px-3 text-[#FF2A5F]">
                                    lib/auth-options.ts
                                  </td>
                                  <td className="py-2.5 px-3">14 Modules</td>
                                  <td className="py-2.5 px-3 text-emerald-400">
                                    0 Detected
                                  </td>
                                  <td className="py-2.5 px-3 text-amber-400">
                                    HIGH (76%)
                                  </td>
                                  <td className="py-2.5 px-3 text-emerald-400">
                                    AUTO-RECONCILED
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                          </div>

                          <div className="rounded-xl border border-[#241429] bg-[#0D0711] overflow-hidden">
                            <div className="flex items-center justify-between border-b border-[#1F1124] bg-[#130A18] px-3.5 py-1.5 font-mono text-[11px] text-zinc-400">
                              <span>&gt;_ CALL GRAPH INVARIANTS</span>
                              <span className="text-emerald-400">
                                Zero Regressions
                              </span>
                            </div>
                            <pre className="p-3.5 font-mono text-[11px] text-zinc-300 overflow-x-auto leading-relaxed">
                              {`acme-cloud/hyper-gateway (Root AST Graph)
 ├── app/api/auth/[...nextauth]/route.ts  ──> [Reconciled: Async Route Context]
 ├── app/dashboard/[workspaceId]/page.tsx ──> [Reconciled: Promise<PageProps>]
 ├── lib/middleware/session-guard.ts      ──> [Reconciled: NextRequest Edge API]
 └── components/ui/modal-trigger.tsx      ──> [Reconciled: React 19 direct ref prop]`}
                            </pre>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  </div>

                  {/* Floating Scroll-Down Circle Button (Matches Images 2 & 3) */}
                  <button
                    type="button"
                    onClick={() => scrollToPosition(520)}
                    className="absolute bottom-28 left-1/2 -translate-x-1/2 flex h-8 w-8 items-center justify-center rounded-full border border-[#2E1A36] bg-[#160C1C]/90 text-zinc-300 shadow-xl backdrop-blur-md hover:text-white cursor-pointer"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>

                  {/* Bottom Sticky Chat Input Bar (Matches Image 3 & video_2.mp4) */}
                  <div className="border-t border-[#1F1124] bg-[#0B060E]/95 px-6 sm:px-10 py-3.5">
                    <div className="rounded-2xl border border-[#2A1730] bg-[#120A17] px-4 py-2.5">
                      <input
                        type="text"
                        readOnly
                        placeholder="Ask anything to audit AST deprecations, trace dependencies, or modernize repos..."
                        className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-zinc-500 outline-none"
                      />
                      <div className="mt-2 flex items-center justify-between">
                        <span className="font-mono text-[11px] text-zinc-500">
                          Graft Agent Studio
                        </span>
                        <button
                          type="button"
                          onClick={() => setPhase("welcome")}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FF2A5F]/40 text-white hover:bg-[#FF2A5F] transition-colors cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* ── COLUMN 3: RIGHT STUDIO SESSIONS SIDEBAR (3 Cols) ── */}
            <aside className="hidden lg:flex lg:col-span-3 flex-col border-l border-[#1F1124] bg-[#0E0712] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-300">
                  STUDIO SESSIONS
                </span>
                <PanelRightClose className="h-3.5 w-3.5 text-zinc-500 hover:text-zinc-300 cursor-pointer" />
              </div>

              {/* + New Studio Session Full-Width Pink Button */}
              <button
                type="button"
                onClick={() => setPhase("welcome")}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF2A5F] py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(255,42,95,0.35)] hover:bg-[#FF2A5F]/90 transition-all cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Studio Session</span>
              </button>

              {/* Search Sessions Input */}
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                <input
                  type="text"
                  readOnly
                  placeholder="Search sessions..."
                  className="w-full rounded-xl border border-[#241429] bg-[#130B18] pl-8 pr-3 py-1.5 text-xs text-zinc-300 placeholder-zinc-500 outline-none"
                />
              </div>

              {/* Recent Sessions List */}
              <div className="space-y-2 pt-1">
                <div className="px-1 font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  RECENT SESSIONS
                </div>

                <div className="space-y-1.5">
                  {recentSessions.map((session) => (
                    <div
                      key={session.id}
                      onClick={() => setPhase("streaming_blast_ready")}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs transition-all cursor-pointer ${
                        session.active
                          ? "border border-[#FF2A5F]/50 bg-[#FF2A5F]/10 font-semibold text-white shadow-[0_0_15px_rgba(255,42,95,0.12)]"
                          : "border border-transparent text-zinc-400 hover:bg-[#150C1B] hover:text-zinc-200"
                      }`}
                    >
                      <MessageSquare
                        className={`h-3.5 w-3.5 shrink-0 ${
                          session.active ? "text-[#FF2A5F]" : "text-zinc-500"
                        }`}
                      />
                      <span className="truncate">{session.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
