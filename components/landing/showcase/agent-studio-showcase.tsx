"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Flame,
  Bot,
  LayoutDashboard,
  GitBranch,
  FolderGit2,
  Clock,
  Cpu,
  ShieldAlert,
  User,
  Sliders,
  LogOut,
  Search,
  Plus,
  FileCode,
  Network,
  GitPullRequest,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  Bell,
  Copy,
  Check,
  Loader2,
  Volume2,
  PanelRightClose,
  MessageSquare,
  Workflow,
  ExternalLink,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { VirtualCursor } from "./virtual-cursor";

interface DemoToolCall {
  id: string;
  summary: string;
  icon: "network" | "code" | "pull" | "deps";
  status: "calling" | "done";
}

const FULL_PROMPT =
  "Perform a deep AST deprecation audit across our connected repositories. Check for Next.js 16 and React 19 breaking changes.";

const TAB1_CODE_LINES = [
  "// Modern Next.js 16 Async Route Signature",
  "type RouteContext = { params: Promise<{ workspaceId: string }> };",
  "",
  "export async function GET(req: Request, ctx: RouteContext) {",
  "  const { workspaceId } = await ctx.params;",
  "  return NextResponse.json({ workspaceId, verified: true });",
  "}",
];

const TAB2_GRAPH_LINES = [
  "veridian-labs/nova-edge-gateway (Call Graph Root)",
  " ├── src/middleware/edge-session.ts      ──> [Reconciled: Async cookies()]",
  " ├── app/api/v2/dispatch/[id]/route.ts   ──> [Reconciled: Promise<Params>]",
  " ├── lib/router/rate-limiter.ts          ──> [Verified: Edge Runtime Safe]",
  " └── components/telemetry/stream-hud.tsx ──> [Reconciled: React 19 ref prop]",
];

const SYNTHESIS_CLOSING =
  "Would you like me to synthesize the manifest updates, verify them in the sandbox, and open Pull Requests for any of these repositories?";

const STATIC_RECENT_SESSIONS = [
  { id: "s2", title: "Trace nova-edge-gateway blast radius" },
  { id: "s3", title: "Synthesize Next.js 16 route codemods" },
  { id: "s4", title: "Audit React 19 action hooks" },
  { id: "s5", title: "Migrate prism-billing-api middleware" },
  { id: "s6", title: "Nightly autonomous security sweep" },
  { id: "s7", title: "Check CVE patches across core repos" },
];

const QUICK_PROMPT_CHIPS = [
  {
    title: "Audit Deprecated AST Syntax",
    desc: "Scan Next.js 16 & React 19 breaking changes across active repos",
    icon: FileCode,
  },
  {
    title: "Trace Dependency Blast Radius",
    desc: "Map caller-callee chains & circular references for core modules",
    icon: Network,
  },
  {
    title: "Synthesize Migration PR Patch",
    desc: "Generate zero-regression code diffs & dependency bumps",
    icon: GitPullRequest,
  },
  {
    title: "Trigger Nightly Autonomous Sweep",
    desc: "Awaken 5-stage modernization pipeline across connected repositories",
    icon: Clock,
  },
];

export function AgentStudioShowcase() {
  // Container & interactive element refs for pixel-exact DOM cursor targeting
  const containerRef = React.useRef<HTMLDivElement>(null);
  const heroInputRef = React.useRef<HTMLDivElement>(null);
  const heroSendBtnRef = React.useRef<HTMLButtonElement>(null);
  const chatScrollRef = React.useRef<HTMLDivElement>(null);
  const thinkingToggleRef = React.useRef<HTMLButtonElement>(null);
  const tab1Ref = React.useRef<HTMLButtonElement>(null);
  const tab2Ref = React.useRef<HTMLButtonElement>(null);
  const scrollBottomBtnRef = React.useRef<HTMLButtonElement>(null);
  const copyBtnRef = React.useRef<HTMLButtonElement>(null);
  const speakBtnRef = React.useRef<HTMLButtonElement>(null);
  const newSessionBtnRef = React.useRef<HTMLButtonElement>(null);

  // Studio UI State (1:1 mirror of AgentStudioView)
  const [viewMode, setViewMode] = React.useState<"welcome" | "chat">("welcome");
  const [typedPrompt, setTypedPrompt] = React.useState("");
  const [isInputFocused, setIsInputFocused] = React.useState(false);

  const [isStreaming, setIsStreaming] = React.useState(false);
  const [thinkingSec, setThinkingSec] = React.useState(0);
  const [completedDuration, setCompletedDuration] = React.useState<
    number | undefined
  >(undefined);
  const [isAccordionOpen, setIsAccordionOpen] = React.useState(false);
  const [toolCalls, setToolCalls] = React.useState<DemoToolCall[]>([]);

  // Swarm Tabs progressive arrival & streaming state
  const [visibleTabs, setVisibleTabs] = React.useState<
    Array<"tab1" | "tab2" | "tab3">
  >([]);
  const [activeTab, setActiveTab] = React.useState<"tab1" | "tab2" | "tab3">(
    "tab1",
  );
  const [tab1Stage, setTab1Stage] = React.useState(0); // 0..4 progressive sections
  const [tab1CodeLines, setTab1CodeLines] = React.useState(0);
  const [tab2Streaming, setTab2Streaming] = React.useState(false);
  const [tab2Stage, setTab2Stage] = React.useState(0); // 0..3 progressive sections
  const [synthesisStage, setSynthesisStage] = React.useState(0); // 0..3
  const [closingWordCount, setClosingWordCount] = React.useState(0);

  // Scroll & action bar states
  const [showScrollBottom, setShowScrollBottom] = React.useState(false);
  const [copiedAction, setCopiedAction] = React.useState(false);
  const [isSpeaking, setIsSpeaking] = React.useState(false);

  // Virtual Cursor state
  const [cursorPos, setCursorPos] = React.useState({ x: 52, y: 54 });
  const [isClicking, setIsClicking] = React.useState(false);
  const [cursorLabel, setCursorLabel] = React.useState<string | undefined>(
    undefined,
  );

  // Compute exact percentage coordinates of any DOM node inside containerRef
  const moveCursorTo = React.useCallback(
    (
      targetRef: React.RefObject<HTMLElement | null>,
      offsetX = 0.5,
      offsetY = 0.5,
      label?: string,
    ) => {
      const container = containerRef.current;
      const el = targetRef.current;
      if (!container || !el) return false;

      const cRect = container.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      if (cRect.width === 0 || cRect.height === 0 || eRect.width === 0) {
        return false;
      }

      const x =
        ((eRect.left + eRect.width * offsetX - cRect.left) / cRect.width) * 100;
      const y =
        ((eRect.top + eRect.height * offsetY - cRect.top) / cRect.height) * 100;

      setCursorPos({
        x: Math.max(2, Math.min(98, x)),
        y: Math.max(2, Math.min(98, y)),
      });
      setCursorLabel(label);
      return true;
    },
    [],
  );

  const handleViewportScroll = React.useCallback(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    const isFar = el.scrollHeight - el.scrollTop - el.clientHeight > 80;
    setShowScrollBottom((prev) => (prev !== isFar ? isFar : prev));
  }, []);

  // Live 1s thinking counter while streaming (exact ThinkingAccordion behavior)
  React.useEffect(() => {
    if (!isStreaming) return;
    const interval = setInterval(() => {
      setThinkingSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isStreaming]);

  // ───────────────────────────────────────────────────────────────────────────
  // MASTER ASYNC CHOREOGRAPHY LOOP (Cancellation-Safe, Pixel-Calibrated)
  // ───────────────────────────────────────────────────────────────────────────
  React.useEffect(() => {
    let cancelled = false;
    const rafIds: number[] = [];

    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        setTimeout(() => resolve(), ms);
      });

    const triggerClick = async () => {
      if (cancelled) return;
      setIsClicking(true);
      await sleep(220);
      if (!cancelled) setIsClicking(false);
    };

    const smoothScrollViewport = (targetTop: number, durationMs = 950) =>
      new Promise<void>((resolve) => {
        const el = chatScrollRef.current;
        if (!el || cancelled) {
          resolve();
          return;
        }
        const startTop = el.scrollTop;
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        const clampedTarget = Math.max(0, Math.min(maxScroll, targetTop));
        const delta = clampedTarget - startTop;
        const startTime = performance.now();

        const step = (now: number) => {
          if (cancelled) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - startTime) / durationMs);
          // Ease in-out cubic
          const eased =
            t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          el.scrollTop = startTop + delta * eased;
          handleViewportScroll();

          if (t < 1) {
            rafIds.push(requestAnimationFrame(step));
          } else {
            resolve();
          }
        };
        rafIds.push(requestAnimationFrame(step));
      });

    const resetAllState = () => {
      setViewMode("welcome");
      setTypedPrompt("");
      setIsInputFocused(false);
      setIsStreaming(false);
      setThinkingSec(0);
      setCompletedDuration(undefined);
      setIsAccordionOpen(false);
      setToolCalls([]);
      setVisibleTabs([]);
      setActiveTab("tab1");
      setTab1Stage(0);
      setTab1CodeLines(0);
      setTab2Streaming(false);
      setTab2Stage(0);
      setSynthesisStage(0);
      setClosingWordCount(0);
      setShowScrollBottom(false);
      setCopiedAction(false);
      setIsSpeaking(false);
      setCursorLabel(undefined);
    };

    const closingWords = SYNTHESIS_CLOSING.split(" ");

    const runLoop = async () => {
      while (!cancelled) {
        // ── PHASE 0: Reset to Welcome Hero ──
        resetAllState();
        await sleep(650);
        if (cancelled) break;

        // ── PHASE 1: Move cursor to centered input box, click, and type ──
        moveCursorTo(heroInputRef, 0.32, 0.36, "Focusing prompt input");
        await sleep(750);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;
        setIsInputFocused(true);
        setCursorLabel("Typing AST audit instruction...");

        for (let i = 3; i <= FULL_PROMPT.length; i += 3) {
          if (cancelled) break;
          setTypedPrompt(FULL_PROMPT.slice(0, i));
          await sleep(24);
        }
        if (cancelled) break;
        setTypedPrompt(FULL_PROMPT);
        await sleep(320);
        if (cancelled) break;

        // ── PHASE 2: Move cursor directly onto Send Button & click ──
        moveCursorTo(heroSendBtnRef, 0.5, 0.5, "Dispatching to Swarm");
        await sleep(650);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;

        // ── PHASE 3: Instant user bubble + Thinking counter starts (no chevron yet) ──
        setTypedPrompt("");
        setIsInputFocused(false);
        setViewMode("chat");
        setIsStreaming(true);
        setThinkingSec(1);
        setCursorLabel(undefined);
        await sleep(1350);
        if (cancelled) break;

        // ── PHASE 4: Tools start with live spinners -> Thinking becomes Accordion -> Cursor opens it ──
        setToolCalls([
          {
            id: "t1",
            summary: "Loaded 4 connected repositories for AST workspace scan.",
            icon: "network",
            status: "calling",
          },
        ]);
        await sleep(350);
        if (cancelled) break;

        moveCursorTo(thinkingToggleRef, 0.5, 0.5, "Inspecting live tool calls");
        await sleep(650);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;
        setIsAccordionOpen(true);

        await sleep(450);
        if (cancelled) break;

        // Tool 1 finishes, Tool 2 starts calling
        setToolCalls([
          {
            id: "t1",
            summary: "Loaded 4 connected repositories for AST workspace scan.",
            icon: "network",
            status: "done",
          },
          {
            id: "t2",
            summary:
              "Scanning Next.js 16 & React 19 AST patterns in veridian-core-web...",
            icon: "code",
            status: "calling",
          },
        ]);
        await sleep(650);
        if (cancelled) break;

        // Tool 3 starts calling in parallel
        setToolCalls((prev) => [
          ...prev,
          {
            id: "t3",
            summary:
              "Tracing async route handler blast radius in nova-edge-gateway...",
            icon: "network",
            status: "calling",
          },
        ]);
        await sleep(550);
        if (cancelled) break;

        // ── PHASE 5: First Tab begins streaming (ONLY Tab 1 pill appears now) ──
        setToolCalls((prev) =>
          prev.map((tc) =>
            tc.id === "t2"
              ? {
                  ...tc,
                  summary:
                    "AST audit completed on veridian-core-web: 18 patterns mapped.",
                  status: "done",
                }
              : tc,
          ),
        );
        setVisibleTabs(["tab1"]);
        setActiveTab("tab1");
        setTab1Stage(1);
        moveCursorTo(chatScrollRef, 0.62, 0.34, "Streaming Tab 1 AST Audit");

        await sleep(550);
        if (cancelled) break;
        setTab1Stage(2);

        // Stream first few lines of code snippet in Tab 1
        for (let l = 1; l <= 4; l++) {
          if (cancelled) break;
          setTab1CodeLines(l);
          await sleep(150);
        }
        if (cancelled) break;

        // ── PHASE 6: Second AI Tab starts streaming -> Tab 2 pill pops in right away ──
        setTab2Streaming(true);
        setVisibleTabs(["tab1", "tab2"]);
        setTab2Stage(1);
        setToolCalls((prev) => [
          ...prev.map((tc: DemoToolCall): DemoToolCall =>
            tc.id === "t3"
              ? {
                  ...tc,
                  summary:
                    "Dependency blast radius mapped: 14 callers, 0 circular chains.",
                  status: "done",
                }
              : tc,
          ),
          {
            id: "t4",
            summary:
              "Checking manifest CVE advisories & sandbox upgrade targets...",
            icon: "pull",
            status: "calling",
          },
        ]);

        // Finish streaming remaining code lines in Tab 1
        for (let l = 5; l <= TAB1_CODE_LINES.length; l++) {
          if (cancelled) break;
          setTab1CodeLines(l);
          await sleep(140);
        }
        if (cancelled) break;

        // Tab 3 joins shortly after as its stream begins
        setVisibleTabs(["tab1", "tab2", "tab3"]);
        setTab1Stage(3); // Advisory cards appear on Tab 1
        setTab2Stage(2); // Tab 2 streams deeper in background
        await sleep(450);
        if (cancelled) break;

        // Executive Synthesis begins streaming at the bottom below the tab content
        setSynthesisStage(1);
        await sleep(400);
        if (cancelled) break;
        setSynthesisStage(2);

        // ── PHASE 7: Scroll DOWN on Tab 1 while Tab 2 is still streaming to inspect bottom ──
        moveCursorTo(chatScrollRef, 0.56, 0.55, "Scrolling Tab 1 to bottom");
        await sleep(300);
        if (cancelled) break;
        await smoothScrollViewport(9999, 1050);
        if (cancelled) break;

        // Stream the closing executive synthesis sentence while viewing bottom
        setSynthesisStage(3);
        for (let w = 4; w <= closingWords.length; w += 4) {
          if (cancelled) break;
          setClosingWordCount(w);
          await sleep(75);
        }
        if (cancelled) break;
        setClosingWordCount(closingWords.length);

        // Mark final tool done
        setToolCalls((prev) =>
          prev.map((tc) =>
            tc.id === "t4"
              ? {
                  ...tc,
                  summary:
                    "Verified Next.js 16.4.5 & React 19.2.4 upgrade plan across 4 repos.",
                  status: "done",
                }
              : tc,
          ),
        );
        await sleep(800);
        if (cancelled) break;

        // ── PHASE 8: Scroll back UP -> Switch to Tab 2 -> Scroll DOWN as full stream completes ──
        moveCursorTo(chatScrollRef, 0.52, 0.36, "Scrolling up to Swarm Tabs");
        await smoothScrollViewport(0, 900);
        if (cancelled) break;
        await sleep(350);
        if (cancelled) break;

        // Move cursor directly onto Tab 2 pill ("AST: nova-edge-gateway")
        moveCursorTo(tab2Ref, 0.5, 0.5, "Switching to nova-edge-gateway");
        await sleep(600);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;
        setActiveTab("tab2");
        setTab2Stage(3);
        await sleep(450);
        if (cancelled) break;

        // Scroll down on Tab 2 to inspect its report & executive action plan
        moveCursorTo(chatScrollRef, 0.56, 0.56, "Reviewing Tab 2 blast radius");
        await smoothScrollViewport(9999, 950);
        if (cancelled) break;

        // ── Full stream completes (Removed Copy & Speak clicks per user request) ──
        setTab2Streaming(false);
        setIsStreaming(false);
        setCompletedDuration(24);
        await sleep(1500);
        if (cancelled) break;

        // ── Move cursor directly to "+ New Studio Session" button & click to repeat ──
        const movedToNewSession = moveCursorTo(
          newSessionBtnRef,
          0.5,
          0.5,
          "Starting New Studio Session",
        );
        if (movedToNewSession) {
          await sleep(750);
          if (cancelled) break;
          await triggerClick();
          if (cancelled) break;
        }
        await sleep(400);
      }
    };

    runLoop();

    return () => {
      cancelled = true;
      rafIds.forEach(cancelAnimationFrame);
    };
  }, [moveCursorTo, handleViewportScroll]);

  const formattedSeconds =
    thinkingSec < 10 ? `0${thinkingSec}` : `${thinkingSec}`;
  const hasTools = toolCalls.length > 0;
  const thinkingHeaderText = isStreaming
    ? `Thinking... ${thinkingSec > 0 ? `(${formattedSeconds}s)` : ""}`
    : completedDuration !== undefined
      ? `Thought for ${completedDuration}s`
      : "Thought";

  const closingWords = SYNTHESIS_CLOSING.split(" ");

  const workspaceLinks = [
    { label: "Dashboard", icon: LayoutDashboard, active: false },
    { label: "Agent Studio", icon: Bot, active: true },
    { label: "Connect Repos", icon: GitBranch, active: false },
    { label: "Codebase Map", icon: FolderGit2, active: false },
    { label: "Nightly Automations", icon: Clock, active: false },
    { label: "Migration Studio", icon: Cpu, active: false },
    { label: "Security Watch", icon: ShieldAlert, active: false },
  ];

  const manageLinks = [
    { label: "Profile", icon: User },
    { label: "Settings", icon: Sliders },
  ];

  // Dynamic history list matching AgentStudioView displayConversations behavior
  const sidebarSessions = React.useMemo(() => {
    if (viewMode === "chat") {
      return [
        {
          id: "live-session",
          title: "Perform a deep AST deprecation audit...",
          isLive: true,
        },
        ...STATIC_RECENT_SESSIONS.map((s) => ({ ...s, isLive: false })),
      ];
    }
    return STATIC_RECENT_SESSIONS.map((s) => ({ ...s, isLive: false }));
  }, [viewMode]);

  return (
    <div className="relative mx-auto w-full max-w-6xl select-none text-left">
      {/* Outer Ambient Crimson Halo */}
      <div className="pointer-events-none absolute -inset-1 rounded-3xl bg-gradient-to-r from-[#FF2A5F]/20 via-[#8A1834]/15 to-[#FF2A5F]/20 blur-2xl opacity-75" />

      {/* Main Showcase Application Frame (1:1 DashboardLayout + AgentStudioView) */}
      <div
        ref={containerRef}
        className="relative h-[680px] sm:h-[710px] w-full rounded-3xl border border-border bg-background text-foreground shadow-2xl overflow-hidden font-sans flex text-left"
      >
        {/* Global Ambient Radial Background (Exact DashboardLayout aura) */}
        <div className="pointer-events-none absolute inset-0 z-0 bg-crimson-aura opacity-90" />

        {/* Virtual Autonomous Cursor Layer */}
        <div className="pointer-events-none absolute inset-0 z-50">
          <VirtualCursor
            x={cursorPos.x}
            y={cursorPos.y}
            isClicking={isClicking}
            label={cursorLabel}
            color="#FF2A5F"
          />
        </div>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 1. LEFT WORKSPACE SIDEBAR (Exact DashboardSidebar.tsx)             */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <aside className="relative z-20 hidden md:flex w-[215px] min-w-[215px] h-full bg-background/65 backdrop-blur-2xl backdrop-saturate-150 border-r border-border flex-col justify-between shrink-0 pointer-events-none text-left">
          <div className="flex flex-col flex-1 overflow-hidden py-4 px-3 text-left">
            {/* Brand Header */}
            <div className="flex items-center gap-3 px-2.5 py-1 mb-5 text-left">
              <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-crimson/40 bg-crimson/15 text-crimson shadow-crimson-glow">
                <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-crimson opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-crimson" />
                </span>
                <Flame className="h-4 w-4 fill-crimson text-crimson" />
              </div>
              <div className="flex flex-col text-left">
                <div className="flex items-center gap-1.5 font-bold text-sm tracking-tight text-foreground text-left">
                  <span>GRAFT</span>
                  <span className="text-crimson font-mono text-xs font-semibold">
                    AI
                  </span>
                </div>
                <span className="text-[10px] text-muted-foreground font-mono tracking-wide text-left">
                  Modernization Ops
                </span>
              </div>
            </div>

            {/* WORKSPACE Group */}
            <div className="mb-5 text-left">
              <div className="px-2.5 mb-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground font-semibold text-left">
                Workspace
              </div>
              <nav className="space-y-1 text-left">
                {workspaceLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className={cn(
                        "flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all",
                        item.active
                          ? "bg-crimson/15 text-foreground border border-crimson/40 shadow-crimson-glow font-semibold"
                          : "text-muted-foreground border border-transparent",
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-3.5 w-3.5 shrink-0",
                          item.active
                            ? "text-crimson"
                            : "text-muted-foreground",
                        )}
                      />
                      <span className="truncate text-left">{item.label}</span>
                    </div>
                  );
                })}
              </nav>
            </div>

            {/* MANAGE Group */}
            <div className="text-left">
              <div className="px-2.5 mb-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground font-semibold text-left">
                Manage
              </div>
              <nav className="space-y-1">
                {manageLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground border border-transparent text-left"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span className="text-left">{item.label}</span>
                    </div>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Bottom Profile Card */}
          <div className="p-3 border-t border-border bg-background/40 backdrop-blur-xl">
            <div className="flex items-center justify-between p-2 rounded-lg border border-border/70 bg-card/70 backdrop-blur-xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-7 w-7 shrink-0 rounded-full border border-amber-500/40 bg-amber-500/20 flex items-center justify-center font-bold text-xs text-amber-300">
                  AR
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-foreground truncate">
                    Alex Rivera
                  </div>
                  <div className="text-[10px] text-muted-foreground truncate font-mono">
                    alex@veridian-labs.io
                  </div>
                </div>
              </div>
              <div className="p-1 rounded-md text-muted-foreground">
                <LogOut className="h-3.5 w-3.5" />
              </div>
            </div>
          </div>
        </aside>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* 2. MAIN COLUMN: NAVBAR + (CENTER STUDIO + RIGHT SESSIONS)          */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <div className="relative z-10 flex-1 flex flex-col h-full min-w-0 overflow-hidden pointer-events-none text-left">
          {/* TOP NAVBAR (Exact DashboardNavbar.tsx) */}
          <header className="h-14 min-h-[56px] border-b border-border bg-background/65 backdrop-blur-2xl backdrop-saturate-150 px-5 flex items-center justify-between shrink-0 z-30">
            {/* Global Command Search */}
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <div className="w-full h-8 rounded-lg border border-border bg-card/75 backdrop-blur-md pl-9 pr-11 text-[11px] text-muted-foreground flex items-center">
                <span className="truncate">
                  Search repositories, flagged symbols, PRs...
                </span>
              </div>
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-border bg-secondary/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                ⌘K
              </kbd>
            </div>

            {/* Right Telemetry & Actions */}
            <div className="flex items-center gap-2.5 shrink-0 ml-3">
              {/* Notification Bell */}
              <div className="relative flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card/75 text-muted-foreground">
                <Bell className="h-3.5 w-3.5" />
                <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-crimson text-[9px] font-bold text-white shadow-crimson-glow">
                  5
                </span>
              </div>

              {/* 4 Repos Connected Pill */}
              <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/50 backdrop-blur-md px-3 py-1 text-[11px] font-medium text-emerald-400 shadow-sm">
                <GitBranch className="h-3 w-3 text-emerald-400" />
                <span>4 Repos Connected</span>
              </div>

              {/* + Connect Repo */}
              <div className="inline-flex items-center gap-1.5 rounded-full border border-crimson bg-crimson px-3.5 py-1.5 text-[11px] font-bold text-white shadow-crimson-glow">
                <Plus className="h-3 w-3 stroke-[3]" />
                <span>Connect Repo</span>
              </div>
            </div>
          </header>

          {/* LOWER WORKSPACE BODY: CENTER AGENT STUDIO + RIGHT SESSIONS SIDEBAR */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* ── CENTER AGENT STUDIO VIEWPORT ── */}
            <div className="relative flex-1 flex flex-col h-full min-w-0 overflow-hidden bg-transparent">
              {viewMode === "welcome" ? (
                /* ═════════════════════════════════════════════════════════ */
                /* STATE 1: CENTERED HERO VIEW (Exact StudioInput centered) */
                /* ═════════════════════════════════════════════════════════ */
                <div className="w-full h-full flex flex-col justify-center items-center px-5 py-6 animate-in fade-in duration-300">
                  {/* Hero Header */}
                  <div className="text-center mb-6 max-w-xl">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF2A5F]/10 border border-[#FF2A5F]/25 text-[#FF2A5F] text-[11px] font-mono mb-3.5 shadow-[0_0_15px_rgba(255,42,95,0.15)]">
                      <Workflow className="h-3 w-3" />
                      <span>Autonomous Modernization Swarm</span>
                    </div>

                    <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2 leading-tight">
                      What codebase are we modernizing today?
                    </h2>

                    <p className="text-xs text-zinc-400 leading-relaxed max-w-md mx-auto">
                      Orchestrate AST auditors, dependency blast radius tracers,
                      and automated PR synthesizers with in-chat intelligence.
                    </p>
                  </div>

                  {/* Centered Glassmorphic Input Box */}
                  <div className="w-full max-w-xl">
                    <div
                      ref={heroInputRef}
                      className={cn(
                        "relative rounded-2xl bg-card/85 backdrop-blur-2xl border transition-all shadow-xl p-2.5",
                        isInputFocused
                          ? "border-crimson/60 shadow-crimson-glow"
                          : "border-border",
                      )}
                    >
                      <div className="w-full px-3 py-2 text-xs text-foreground leading-relaxed min-h-[46px] text-left">
                        {typedPrompt ? (
                          <span>
                            {typedPrompt}
                            <span className="inline-block h-3.5 w-[2px] bg-[#FF2A5F] ml-0.5 align-middle animate-pulse" />
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            Ask anything to audit AST deprecations, trace
                            dependencies, or modernize repos...
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1 px-1">
                        <span className="text-[10px] text-zinc-500 font-mono">
                          Press Enter to dispatch • Shift + Enter for newline
                        </span>

                        <button
                          ref={heroSendBtnRef}
                          type="button"
                          className={cn(
                            "h-8 w-8 rounded-xl bg-gradient-to-r from-[#FF2A5F] to-[#D91B4B] text-white flex items-center justify-center transition-all",
                            typedPrompt.trim()
                              ? "opacity-100 shadow-[0_0_12px_rgba(255,42,95,0.35)]"
                              : "opacity-30 shadow-none",
                          )}
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 4 Quick Prompt Chips (Exact StudioInput.tsx) */}
                  <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-xl">
                    {QUICK_PROMPT_CHIPS.map((chip) => {
                      const Icon = chip.icon;
                      return (
                        <div
                          key={chip.title}
                          className="p-3 rounded-xl bg-[#120B16]/70 border border-[#26152B] text-left shadow-xs"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <div className="h-6 w-6 rounded-lg bg-[#FF2A5F]/10 border border-[#FF2A5F]/20 flex items-center justify-center text-[#FF2A5F]">
                              <Icon className="h-3 w-3" />
                            </div>
                            <span className="text-xs font-semibold text-zinc-200">
                              {chip.title}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400 line-clamp-1 leading-normal">
                            {chip.desc}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* ═════════════════════════════════════════════════════════ */
                /* STATE 2: ACTIVE STREAMING THREAD (Exact AgentStudioView) */
                /* ═════════════════════════════════════════════════════════ */
                <div
                  ref={chatScrollRef}
                  onScroll={handleViewportScroll}
                  className="relative flex-1 flex flex-col h-full overflow-y-auto w-full overscroll-y-contain scrollbar-thin"
                >
                  {/* Scrollable Message Thread */}
                  <div className="flex-1 w-full px-6 sm:px-8 pt-6 pb-4 space-y-5 text-left">
                    {/* User Prompt Bubble (Exact AgentStudioView styling) */}
                    <div className="flex justify-end animate-in fade-in duration-150">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#1F0E20] border border-[#FF2A5F]/40 px-3.5 py-2.5 text-xs text-white shadow-[0_0_15px_rgba(255,42,95,0.15)] leading-relaxed font-sans text-left">
                        <p className="whitespace-pre-wrap">{FULL_PROMPT}</p>
                      </div>
                    </div>

                    {/* Assistant Turn */}
                    <div className="w-full space-y-3 text-left">
                      {/* 1. ThinkingAccordion (1:1 match with thinking-accordion.tsx) */}
                      <div className="mb-1.5 select-none font-sans overflow-visible">
                        {isStreaming && !hasTools ? (
                          <div className="pt-0.5 pb-1 animate-in fade-in duration-150">
                            <span className="thinking-text text-[13px] font-medium leading-relaxed inline-block">
                              {thinkingHeaderText}
                            </span>
                          </div>
                        ) : (
                          <>
                            <button
                              ref={thinkingToggleRef}
                              type="button"
                              className="inline-flex items-center gap-1.5 text-[13px] text-zinc-400 pt-0.5 pb-1 group overflow-visible"
                            >
                              <span
                                className={
                                  isStreaming
                                    ? "thinking-text font-medium"
                                    : "text-zinc-400"
                                }
                              >
                                {thinkingHeaderText}
                              </span>
                              <ChevronDown
                                className={cn(
                                  "h-3.5 w-3.5 text-zinc-400 transition-transform duration-200",
                                  isAccordionOpen
                                    ? "rotate-0 text-white"
                                    : "-rotate-90",
                                )}
                              />
                            </button>

                            <AnimatePresence>
                              {isAccordionOpen && (
                                <motion.div
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: "auto" }}
                                  exit={{ opacity: 0, height: 0 }}
                                  className="mt-1.5 pl-2 space-y-1.5 text-xs text-zinc-300 overflow-hidden pb-1"
                                >
                                  {toolCalls.map((tc) => (
                                    <motion.div
                                      key={tc.id}
                                      initial={{ opacity: 0, x: -6 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      className="flex items-center gap-2 py-0.5"
                                    >
                                      <span className="shrink-0">
                                        {tc.status === "calling" ? (
                                          <Loader2 className="h-3.5 w-3.5 text-[#FF2A5F] animate-spin" />
                                        ) : tc.icon === "code" ? (
                                          <FileCode className="h-3.5 w-3.5 text-[#FF2A5F]" />
                                        ) : tc.icon === "pull" ? (
                                          <GitPullRequest className="h-3.5 w-3.5 text-emerald-400" />
                                        ) : (
                                          <Network className="h-3.5 w-3.5 text-sky-400" />
                                        )}
                                      </span>
                                      <span className="text-[12px] font-sans text-zinc-300 truncate">
                                        {tc.summary}
                                      </span>
                                    </motion.div>
                                  ))}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </>
                        )}
                      </div>

                      {/* 2. SwarmTabs (Exact swarm-tabs.tsx — tabs appear ONLY when streaming starts) */}
                      {visibleTabs.length > 0 && (
                        <div className="w-full space-y-3 font-sans animate-in fade-in duration-200">
                          {/* Dynamic Pill Bar */}
                          <div className="flex items-center gap-1.5 pb-1 pt-0.5 overflow-x-auto scrollbar-thin">
                            {visibleTabs.includes("tab1") && (
                              <motion.button
                                ref={tab1Ref}
                                type="button"
                                initial={{ opacity: 0, scale: 0.9, x: -8 }}
                                animate={{ opacity: 1, scale: 1, x: 0 }}
                                className={cn(
                                  "flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-all whitespace-nowrap shrink-0",
                                  activeTab === "tab1"
                                    ? "bg-[#FF2A5F] text-white font-bold shadow-[0_0_12px_rgba(255,42,95,0.35)]"
                                    : "text-zinc-400 bg-[#1A0F20] border border-[#2B1832]",
                                )}
                              >
                                <FileCode className="h-3.5 w-3.5" />
                                <span>AST: veridian-core-web</span>
                              </motion.button>
                            )}

                            {visibleTabs.includes("tab2") && (
                              <motion.button
                                ref={tab2Ref}
                                type="button"
                                initial={{ opacity: 0, scale: 0.9, x: -8 }}
                                animate={{ opacity: 1, scale: 1, x: 0 }}
                                className={cn(
                                  "flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-all whitespace-nowrap shrink-0",
                                  activeTab === "tab2"
                                    ? "bg-[#FF2A5F] text-white font-bold shadow-[0_0_12px_rgba(255,42,95,0.35)]"
                                    : "text-zinc-400 bg-[#1A0F20] border border-[#2B1832]",
                                )}
                              >
                                <FileCode className="h-3.5 w-3.5" />
                                <span>AST: nova-edge-gateway</span>
                              </motion.button>
                            )}

                            {visibleTabs.includes("tab3") && (
                              <motion.button
                                type="button"
                                initial={{ opacity: 0, scale: 0.9, x: -8 }}
                                animate={{ opacity: 1, scale: 1, x: 0 }}
                                className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs text-zinc-400 bg-[#1A0F20] border border-[#2B1832] whitespace-nowrap shrink-0"
                              >
                                <FileCode className="h-3.5 w-3.5" />
                                <span>AST: prism-billing-api</span>
                              </motion.button>
                            )}
                          </div>

                          {/* ── TAB 1 CONTENT: Specialized AST & API Deprecation Audit Report ── */}
                          {activeTab === "tab1" && (
                            <div className="space-y-4 text-xs text-zinc-300 leading-relaxed">
                              {/* Section 1: Header & Stack Verification (Matches Screenshot 1) */}
                              {tab1Stage >= 1 && (
                                <motion.div
                                  initial={{ opacity: 0, y: 5 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className="space-y-2.5"
                                >
                                  <h3 className="text-[15px] font-bold text-white tracking-tight">
                                    Specialized AST &amp; API Deprecation Audit
                                    Report
                                  </h3>
                                  <div className="space-y-1 text-xs">
                                    <div>
                                      <span className="font-semibold text-white">
                                        Target Repository:{" "}
                                      </span>
                                      <code className="rounded bg-[#FF2A5F]/15 border border-[#FF2A5F]/25 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                        veridian-labs/veridian-core-web
                                      </code>
                                    </div>
                                    <div>
                                      <span className="font-semibold text-white">
                                        Focus Area:{" "}
                                      </span>
                                      <code className="rounded bg-[#FF2A5F]/15 border border-[#FF2A5F]/25 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                        next
                                      </code>
                                      <span className="text-zinc-300">
                                        {" "}
                                        / Next.js App Router Stack
                                      </span>
                                    </div>
                                    <div>
                                      <span className="font-semibold text-white">
                                        Audit Status:{" "}
                                      </span>
                                      <span className="text-zinc-300">
                                        {tab1Stage >= 3
                                          ? "Completed"
                                          : "Scanning AST nodes..."}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="pt-2 space-y-1.5">
                                    <h4 className="font-bold text-white text-[13px]">
                                      1. Stack &amp; Architecture Verification
                                    </h4>
                                    <p className="text-zinc-300">
                                      The repository utilizes Next.js with App
                                      Router architecture and React 19:
                                    </p>
                                    <ul className="space-y-1.5 pl-4 list-disc marker:text-zinc-500">
                                      <li>
                                        <span className="font-semibold text-white">
                                          Next.js Version:{" "}
                                        </span>
                                        <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                          16.2.10
                                        </code>{" "}
                                        (
                                        <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                          eslint-config-next: 16.2.10
                                        </code>
                                        )
                                      </li>
                                      <li>
                                        <span className="font-semibold text-white">
                                          React / React DOM:{" "}
                                        </span>
                                        <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                          19.2.4
                                        </code>
                                      </li>
                                      <li>
                                        <span className="font-semibold text-white">
                                          Auth Session Adapter:{" "}
                                        </span>
                                        <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                          ^4.24.14
                                        </code>{" "}
                                        with asynchronous App Router context
                                        adapter
                                      </li>
                                      <li>
                                        <span className="font-semibold text-white">
                                          Configuration Format:{" "}
                                        </span>
                                        <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                          next.config.ts
                                        </code>{" "}
                                        (TypeScript configuration using{" "}
                                        <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                          NextConfig
                                        </code>
                                        )
                                      </li>
                                    </ul>
                                  </div>
                                </motion.div>
                              )}

                              {/* Section 2: Next.js Core AST & Route Handler Analysis */}
                              {tab1Stage >= 2 && (
                                <motion.div
                                  initial={{ opacity: 0, y: 5 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className="space-y-2 pt-1"
                                >
                                  <h4 className="font-bold text-white text-[13px]">
                                    2. Next.js Core AST &amp; Route Handler
                                    Analysis
                                  </h4>
                                  <p className="text-zinc-300">
                                    Affected route{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      app/api/workspaces/[workspaceId]/route.ts
                                    </code>{" "}
                                    requires explicit{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      Promise
                                    </code>{" "}
                                    unwrapping for dynamic params in Next.js 16:
                                  </p>

                                  <div className="rounded-xl border border-border bg-[#0C0610] overflow-hidden">
                                    <div className="flex items-center justify-between border-b border-border/80 bg-[#120A17] px-3 py-1.5 font-mono text-[10px] text-zinc-400">
                                      <span>&gt;_ typescript</span>
                                      <span className="text-zinc-500">
                                        Codemod Patch Ready
                                      </span>
                                    </div>
                                    <pre className="p-3 font-mono text-[11px] text-zinc-300 overflow-x-auto leading-relaxed">
                                      {TAB1_CODE_LINES.slice(
                                        0,
                                        Math.max(1, tab1CodeLines),
                                      ).map((line, i) => (
                                        <div key={i} className="min-h-[1.1rem]">
                                          {line}
                                        </div>
                                      ))}
                                      {tab1CodeLines <
                                        TAB1_CODE_LINES.length && (
                                        <span className="inline-block h-3 w-1 bg-[#FF2A5F] animate-pulse align-middle" />
                                      )}
                                    </pre>
                                  </div>
                                </motion.div>
                              )}

                              {/* Section 3: Dependency & CVE Advisory Cards (Matches Screenshot 2) */}
                              {tab1Stage >= 3 && (
                                <motion.div
                                  initial={{ opacity: 0, y: 5 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1"
                                >
                                  {[
                                    {
                                      pkg: "next",
                                      avoid:
                                        "10.0.0 - <15.5.28, 16.0.0 - <16.3.8",
                                      upgrade: "16.4.5",
                                    },
                                    {
                                      pkg: "next (edge)",
                                      avoid:
                                        "10.0.0 - <15.5.28, 16.0.0 - <16.4.1",
                                      upgrade: "16.4.5",
                                    },
                                    {
                                      pkg: "next-auth",
                                      avoid: "4.10.3 - <4.24.15",
                                      upgrade: "4.24.15",
                                    },
                                  ].map((adv, idx) => (
                                    <div
                                      key={idx}
                                      className="rounded-xl border border-border bg-[#120A17]/80 p-2.5 space-y-1.5"
                                    >
                                      <div className="text-[10px] font-mono text-zinc-400 truncate">
                                        Avoid: {adv.avoid}
                                      </div>
                                      <div className="flex items-center justify-between text-[10px] font-mono">
                                        <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                                          <TrendingUp className="h-3 w-3" />
                                          UPGRADE: {adv.upgrade}
                                        </span>
                                        <span className="inline-flex items-center gap-0.5 text-zinc-400">
                                          Advisory
                                          <ExternalLink className="h-2.5 w-2.5" />
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </motion.div>
                              )}
                            </div>
                          )}

                          {/* ── TAB 2 CONTENT: Dependency Blast Radius & Edge Audit ── */}
                          {activeTab === "tab2" && (
                            <motion.div
                              initial={{ opacity: 0, y: 4 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="space-y-4 text-xs text-zinc-300 leading-relaxed"
                            >
                              <div className="space-y-2">
                                <h3 className="text-[15px] font-bold text-white tracking-tight">
                                  AST &amp; Dependency Blast Radius Audit
                                </h3>
                                <div className="space-y-1 text-xs">
                                  <div>
                                    <span className="font-semibold text-white">
                                      Target Repository:{" "}
                                    </span>
                                    <code className="rounded bg-[#FF2A5F]/15 border border-[#FF2A5F]/25 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      veridian-labs/nova-edge-gateway
                                    </code>
                                  </div>
                                  <div>
                                    <span className="font-semibold text-white">
                                      Audit Status:{" "}
                                    </span>
                                    <span className="text-emerald-400 font-medium">
                                      {tab2Streaming
                                        ? "Streaming invariants..."
                                        : "Completed • Zero Regressions"}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Summary Metrics Table */}
                              <div className="overflow-x-auto rounded-xl border border-border bg-[#0C0610]">
                                <table className="w-full text-left font-mono text-[10px]">
                                  <thead>
                                    <tr className="border-b border-border text-zinc-400 uppercase">
                                      <th className="py-2 px-3">
                                        ENTRY SYMBOL
                                      </th>
                                      <th className="py-2 px-3">CALLERS</th>
                                      <th className="py-2 px-3">CYCLES</th>
                                      <th className="py-2 px-3">VERDICT</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    <tr className="text-white font-semibold text-[11px]">
                                      <td className="py-2 px-3 text-[#FF4D79]">
                                        src/middleware/edge-session.ts
                                      </td>
                                      <td className="py-2 px-3">14 Modules</td>
                                      <td className="py-2 px-3 text-emerald-400">
                                        0 Circular
                                      </td>
                                      <td className="py-2 px-3 text-emerald-400">
                                        AUTO-RECONCILED
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>

                              {/* Call Graph Code Block */}
                              <div className="rounded-xl border border-border bg-[#0C0610] overflow-hidden">
                                <div className="flex items-center justify-between border-b border-border/80 bg-[#120A17] px-3 py-1.5 font-mono text-[10px] text-zinc-400">
                                  <span>&gt;_ CALL GRAPH INVARIANTS</span>
                                  <span className="text-emerald-400">
                                    100% Type-Safe
                                  </span>
                                </div>
                                <pre className="p-3 font-mono text-[11px] text-zinc-300 overflow-x-auto leading-relaxed">
                                  {TAB2_GRAPH_LINES.map((line, idx) => (
                                    <div key={idx}>{line}</div>
                                  ))}
                                </pre>
                              </div>
                            </motion.div>
                          )}

                          {/* ── HEAD ARCHITECT EXECUTIVE SYNTHESIS (Exact SwarmTabs bottom block, Matches Screenshot 2) ── */}
                          {synthesisStage >= 1 && (
                            <motion.div
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              className="pt-3 space-y-2.5 text-xs text-foreground leading-relaxed border-t border-[#25152A]/70"
                            >
                              <h4 className="font-bold text-white text-[13px]">
                                Modernization Action Plan
                              </h4>

                              <div className="space-y-1.5">
                                <div className="font-semibold text-zinc-200">
                                  1. Manifest Upgrades (Non-Breaking):
                                </div>
                                <ul className="space-y-1 pl-4 list-disc marker:text-zinc-500 text-zinc-300">
                                  <li>
                                    Bump Next.js to{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      16.4.5
                                    </code>{" "}
                                    across{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      veridian-core-web
                                    </code>
                                    ,{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      nova-edge-gateway
                                    </code>
                                    , and{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      prism-billing-api
                                    </code>
                                    .
                                  </li>
                                  <li>
                                    Bump{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      next-auth
                                    </code>{" "}
                                    to{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      4.24.15
                                    </code>{" "}
                                    and{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      ws
                                    </code>{" "}
                                    to{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[11px] text-[#FF4D79]">
                                      8.21.0
                                    </code>
                                    .
                                  </li>
                                </ul>
                              </div>

                              {synthesisStage >= 2 && (
                                <div className="space-y-1.5">
                                  <div className="font-semibold text-zinc-200">
                                    2. Isolated Sandbox Verification:
                                  </div>
                                  <ul className="space-y-1 pl-4 list-disc marker:text-zinc-500 text-zinc-300">
                                    <li>
                                      Verify candidate package bumps in isolated
                                      cloud micro-VMs to confirm zero TypeScript
                                      compilation or bundling errors before PR
                                      creation.
                                    </li>
                                  </ul>
                                </div>
                              )}

                              {synthesisStage >= 3 && (
                                <p className="text-zinc-200 pt-0.5">
                                  {closingWords
                                    .slice(0, closingWordCount)
                                    .join(" ")}
                                  {closingWordCount < closingWords.length && (
                                    <span className="inline-block h-3.5 w-1 bg-[#FF2A5F] ml-1 animate-pulse align-middle" />
                                  )}
                                </p>
                              )}
                            </motion.div>
                          )}
                        </div>
                      )}

                      {/* 3. Assistant Action Bar: Copy & Speak Aloud (ONLY when completed — Matches Screenshot 2) */}
                      {!isStreaming && completedDuration !== undefined && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mt-2.5 flex items-center gap-1.5 text-muted-foreground select-none"
                        >
                          <button
                            ref={copyBtnRef}
                            type="button"
                            className={cn(
                              "inline-flex items-center gap-1.5 h-7 px-2 rounded-md border transition-colors text-[11px]",
                              copiedAction
                                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                                : "border-transparent hover:bg-secondary/60 text-muted-foreground",
                            )}
                          >
                            {copiedAction ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <button
                            ref={speakBtnRef}
                            type="button"
                            className={cn(
                              "inline-flex items-center gap-1.5 h-7 px-2 rounded-md border transition-colors text-[11px]",
                              isSpeaking
                                ? "border-crimson/40 bg-crimson/10 text-crimson"
                                : "border-transparent hover:bg-secondary/60 text-muted-foreground",
                            )}
                          >
                            <Volume2
                              className={cn(
                                "h-3.5 w-3.5",
                                isSpeaking && "animate-pulse",
                              )}
                            />
                            {isSpeaking && <span>Speaking</span>}
                          </button>
                        </motion.div>
                      )}
                    </div>

                    <div className="h-3" />
                  </div>

                  {/* Sticky Floating Input Bar (Exact AgentStudioView.tsx + StudioInput.tsx) */}
                  <div className="sticky bottom-0 w-full pointer-events-none z-20 pt-6 pb-3.5 bg-gradient-to-t from-background via-background/90 to-transparent">
                    <div className="w-full px-6 sm:px-8">
                      <div className="relative">
                        {/* Dynamic Scroll to Bottom Button (Appears automatically when scrolled up) */}
                        <AnimatePresence>
                          {showScrollBottom && (
                            <motion.button
                              ref={scrollBottomBtnRef}
                              type="button"
                              initial={{ opacity: 0, scale: 0.85, y: 6 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.85, y: 6 }}
                              transition={{ duration: 0.15 }}
                              className="absolute -top-11 left-1/2 -translate-x-1/2 z-30 h-8 w-8 rounded-full bg-card/90 backdrop-blur-md border border-border shadow-lg flex items-center justify-center text-foreground"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </motion.button>
                          )}
                        </AnimatePresence>

                        {/* Floating Input Card */}
                        <div className="relative rounded-2xl bg-card/85 backdrop-blur-2xl border border-border shadow-2xl p-2.5">
                          <div className="w-full px-3 py-1.5 text-xs text-muted-foreground leading-relaxed min-h-[34px]">
                            Ask anything to audit AST deprecations, trace
                            dependencies, or modernize repos...
                          </div>

                          <div className="flex items-center justify-between pt-1 px-1">
                            <span className="text-[10px] text-zinc-500 font-mono">
                              Graft Agent Studio
                            </span>

                            <div
                              className={cn(
                                "h-8 w-8 rounded-xl bg-gradient-to-r from-[#FF2A5F] to-[#D91B4B] text-white flex items-center justify-center transition-all",
                                isStreaming
                                  ? "opacity-60 shadow-none"
                                  : "opacity-30 shadow-none",
                              )}
                            >
                              {isStreaming ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <ArrowUp className="h-4 w-4" />
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* ═══════════════════════════════════════════════════════════════ */}
            {/* 3. RIGHT STUDIO SESSIONS SIDEBAR (Exact StudioHistorySidebar)   */}
            {/* ═══════════════════════════════════════════════════════════════ */}
            <aside className="hidden lg:flex w-[235px] min-w-[235px] h-full bg-background/65 backdrop-blur-2xl backdrop-saturate-150 border-l border-border flex-col justify-between shrink-0 z-20 text-left">
              {/* Top Header & New Session Button */}
              <div className="p-3 border-b border-border flex flex-col gap-2.5 text-left">
                <div className="flex items-center justify-between text-left">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground font-mono text-left">
                    Studio Sessions
                  </span>
                  <div className="h-7 w-7 rounded-lg flex items-center justify-center text-muted-foreground">
                    <PanelRightClose className="h-4 w-4" />
                  </div>
                </div>

                {/* + New Studio Session Button */}
                <button
                  ref={newSessionBtnRef}
                  type="button"
                  className="w-full h-9 px-3 rounded-xl bg-gradient-to-r from-crimson to-[#D91B4B] text-white text-xs font-semibold shadow-crimson-glow flex items-center justify-center gap-2"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Studio Session</span>
                </button>

                {/* Search Input */}
                <div className="relative w-full text-left">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <div className="w-full h-8 pl-8 pr-3 rounded-lg bg-card/75 backdrop-blur-md border border-border text-xs text-muted-foreground flex items-center text-left">
                    Search sessions...
                  </div>
                </div>
              </div>

              {/* Recent Sessions List */}
              <div className="flex-1 overflow-hidden px-2 py-3 space-y-2 text-xs text-left">
                <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500 font-mono text-left">
                  Recent Sessions
                </div>

                <div className="space-y-1">
                  {sidebarSessions.map((session) => {
                    const isActive = viewMode === "chat" && session.isLive;
                    const isGenerating = isActive && isStreaming;
                    return (
                      <div
                        key={session.id}
                        className={cn(
                          "flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl transition-all text-xs",
                          isActive
                            ? "bg-crimson/15 border border-crimson/40 text-foreground shadow-crimson-glow font-medium"
                            : "border border-transparent text-muted-foreground",
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1 text-left">
                          <MessageSquare
                            className={cn(
                              "h-3.5 w-3.5 shrink-0",
                              isActive
                                ? "text-crimson"
                                : "text-muted-foreground",
                            )}
                          />
                          <span className="truncate text-left">{session.title}</span>
                        </div>

                        {/* Live circular loader while generating (Exact StudioHistorySidebar) */}
                        {isGenerating && (
                          <div className="flex items-center justify-center h-5 w-5 shrink-0 text-zinc-400">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
