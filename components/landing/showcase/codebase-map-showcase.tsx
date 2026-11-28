"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ChevronRight,
  Compass,
  Copy,
  Check,
  FileCode,
  Folder,
  FolderOpen,
  FolderGit2,
  GitBranch,
  GitPullRequest,
  Layers,
  Loader2,
  MessageSquare,
  Network,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { VirtualCursor } from "./virtual-cursor";

// ─────────────────────────────────────────────────────────────────────────────
// TYPES & SANITIZED DATA (veridian-labs/nova-edge-gateway)
// ─────────────────────────────────────────────────────────────────────────────
type GraphFilter = "all" | "deprecated" | "routes" | "config";
type CenterTab = "graph" | "files";

interface DemoGraphNode {
  id: string;
  name: string;
  path: string;
  category: "healthy" | "deprecated" | "config" | "utility";
  community: string;
  communityColor: string;
  // 3D coordinates in [-180, 180] space projected into viewport
  x: number;
  y: number;
  z: number;
  size: number;
  deprecatedSymbol?: string;
  line?: number;
}

interface DemoGraphEdge {
  source: string;
  target: string;
}

interface DemoFileNode {
  id: string;
  name: string;
  path: string;
  type: "folder" | "file";
  hasDeprecation?: boolean;
  deprecatedCount?: number;
  children?: DemoFileNode[];
}

interface DemoToolCall {
  id: string;
  summary: string;
  icon: "code" | "network" | "pull";
  status: "calling" | "done";
  files: string[];
}

const REPO_NAME = "nova-edge-gateway";
const REPO_FULL_NAME = "veridian-labs/nova-edge-gateway";

const DEMO_PROMPT =
  "Audit deprecated Next.js 16 APIs and trace the gateway auth dependency chain.";

const GRAPH_NODES: DemoGraphNode[] = [
  {
    id: "app-layout",
    name: "app/layout.tsx",
    path: "app/layout.tsx",
    category: "config",
    community: "ENTRY & CONFIG (3)",
    communityColor: "#F6E05E",
    x: 60,
    y: -75,
    z: 27,
    size: 16,
  },
  {
    id: "next-config",
    name: "next.config.ts",
    path: "next.config.ts",
    category: "config",
    community: "ENTRY & CONFIG (3)",
    communityColor: "#F6E05E",
    x: 138,
    y: -112,
    z: -14,
    size: 11,
  },
  {
    id: "middleware",
    name: "middleware.ts",
    path: "middleware.ts",
    category: "config",
    community: "ENTRY & CONFIG (3)",
    communityColor: "#F6E05E",
    x: 168,
    y: -84,
    z: 10,
    size: 10,
  },
  {
    id: "gateway-route",
    name: "route.ts",
    path: "app/api/gateway/route.ts",
    category: "deprecated",
    community: "API & ROUTES (6)",
    communityColor: "#5B8FF9",
    x: 15,
    y: -18,
    z: 42,
    size: 15,
    deprecatedSymbol: "sync params & headers() access",
    line: 24,
  },
  {
    id: "auth-route",
    name: "route.ts",
    path: "app/api/auth/route.ts",
    category: "healthy",
    community: "API & ROUTES (6)",
    communityColor: "#5B8FF9",
    x: -48,
    y: -42,
    z: 18,
    size: 13,
  },
  {
    id: "billing-route",
    name: "route.ts",
    path: "app/api/billing/route.ts",
    category: "healthy",
    community: "API & ROUTES (6)",
    communityColor: "#5B8FF9",
    x: -115,
    y: 4,
    z: -12,
    size: 12,
  },
  {
    id: "webhooks-route",
    name: "route.ts",
    path: "app/api/webhooks/route.ts",
    category: "healthy",
    community: "API & ROUTES (6)",
    communityColor: "#5B8FF9",
    x: 108,
    y: 12,
    z: 16,
    size: 11,
  },
  {
    id: "telemetry-route",
    name: "route.ts",
    path: "app/api/telemetry/route.ts",
    category: "healthy",
    community: "API & ROUTES (6)",
    communityColor: "#5B8FF9",
    x: 152,
    y: 38,
    z: -24,
    size: 12,
  },
  {
    id: "health-route",
    name: "route.ts",
    path: "app/api/health/route.ts",
    category: "healthy",
    community: "API & ROUTES (6)",
    communityColor: "#5B8FF9",
    x: -178,
    y: 96,
    z: 22,
    size: 15,
  },
  {
    id: "session-guard",
    name: "session-guard.ts",
    path: "lib/auth/session-guard.ts",
    category: "deprecated",
    community: "DATA & SECURITY (4)",
    communityColor: "#4FD1C5",
    x: 52,
    y: 42,
    z: 36,
    size: 16,
    deprecatedSymbol: "legacy cookies().get() without await",
    line: 41,
  },
  {
    id: "token-vault",
    name: "token-vault.ts",
    path: "lib/auth/token-vault.ts",
    category: "healthy",
    community: "DATA & SECURITY (4)",
    communityColor: "#4FD1C5",
    x: 42,
    y: 118,
    z: 8,
    size: 10,
  },
  {
    id: "rbac-policy",
    name: "rbac-policy.ts",
    path: "lib/auth/rbac-policy.ts",
    category: "healthy",
    community: "DATA & SECURITY (4)",
    communityColor: "#4FD1C5",
    x: 96,
    y: 122,
    z: -16,
    size: 10,
  },
  {
    id: "edge-cache",
    name: "edge-cache.ts",
    path: "lib/cache/edge-cache.ts",
    category: "healthy",
    community: "DATA & SECURITY (4)",
    communityColor: "#4FD1C5",
    x: 158,
    y: 88,
    z: 14,
    size: 10,
  },
  {
    id: "stream-broker",
    name: "stream-broker.ts",
    path: "lib/services/stream-broker.ts",
    category: "utility",
    community: "SERVICES & AI (4)",
    communityColor: "#B794F4",
    x: -92,
    y: -36,
    z: 28,
    size: 15,
  },
  {
    id: "rate-limiter",
    name: "rate-limiter.ts",
    path: "lib/services/rate-limiter.ts",
    category: "utility",
    community: "SERVICES & AI (4)",
    communityColor: "#B794F4",
    x: -162,
    y: -18,
    z: -18,
    size: 12,
  },
  {
    id: "fallback-router",
    name: "fallback-router.ts",
    path: "lib/services/fallback-router.ts",
    category: "utility",
    community: "SERVICES & AI (4)",
    communityColor: "#B794F4",
    x: -176,
    y: 26,
    z: 12,
    size: 10,
  },
  {
    id: "payload-adapter",
    name: "payload-adapter.ts",
    path: "lib/services/payload-adapter.ts",
    category: "utility",
    community: "SERVICES & AI (4)",
    communityColor: "#B794F4",
    x: -158,
    y: -66,
    z: -12,
    size: 10,
  },
  {
    id: "dashboard-page",
    name: "page.tsx",
    path: "app/page.tsx",
    category: "healthy",
    community: "UI & VIEWS (3)",
    communityColor: "#68D391",
    x: -24,
    y: 16,
    z: 20,
    size: 13,
  },
  {
    id: "theme-provider",
    name: "theme-provider.tsx",
    path: "components/theme-provider.tsx",
    category: "healthy",
    community: "UI & VIEWS (3)",
    communityColor: "#68D391",
    x: -12,
    y: 78,
    z: -10,
    size: 9,
  },
  {
    id: "stream-hud",
    name: "stream-hud.tsx",
    path: "components/stream-hud.tsx",
    category: "healthy",
    community: "UI & VIEWS (3)",
    communityColor: "#68D391",
    x: 118,
    y: -52,
    z: 8,
    size: 11,
  },
];

const GRAPH_EDGES: DemoGraphEdge[] = [
  { source: "app-layout", target: "next-config" },
  { source: "app-layout", target: "middleware" },
  { source: "app-layout", target: "gateway-route" },
  { source: "app-layout", target: "dashboard-page" },
  { source: "app-layout", target: "stream-broker" },
  { source: "gateway-route", target: "session-guard" },
  { source: "gateway-route", target: "auth-route" },
  { source: "gateway-route", target: "stream-broker" },
  { source: "gateway-route", target: "webhooks-route" },
  { source: "gateway-route", target: "stream-hud" },
  { source: "session-guard", target: "token-vault" },
  { source: "session-guard", target: "rbac-policy" },
  { source: "session-guard", target: "edge-cache" },
  { source: "session-guard", target: "dashboard-page" },
  { source: "session-guard", target: "billing-route" },
  { source: "stream-broker", target: "rate-limiter" },
  { source: "stream-broker", target: "fallback-router" },
  { source: "stream-broker", target: "payload-adapter" },
  { source: "stream-broker", target: "auth-route" },
  { source: "stream-broker", target: "health-route" },
  { source: "billing-route", target: "health-route" },
  { source: "billing-route", target: "fallback-router" },
  { source: "dashboard-page", target: "theme-provider" },
  { source: "webhooks-route", target: "telemetry-route" },
  { source: "webhooks-route", target: "edge-cache" },
  { source: "auth-route", target: "rate-limiter" },
  { source: "auth-route", target: "session-guard" },
  { source: "middleware", target: "gateway-route" },
];

const FILE_TREE: DemoFileNode[] = [
  {
    id: "dir-app",
    name: "app",
    path: "app",
    type: "folder",
    children: [
      {
        id: "dir-api",
        name: "api",
        path: "app/api",
        type: "folder",
        children: [
          {
            id: "dir-gateway",
            name: "gateway",
            path: "app/api/gateway",
            type: "folder",
            children: [
              {
                id: "file-gateway-route",
                name: "route.ts",
                path: "app/api/gateway/route.ts",
                type: "file",
                hasDeprecation: true,
                deprecatedCount: 2,
              },
            ],
          },
          {
            id: "dir-auth",
            name: "auth",
            path: "app/api/auth",
            type: "folder",
            children: [
              {
                id: "file-auth-route",
                name: "route.ts",
                path: "app/api/auth/route.ts",
                type: "file",
              },
            ],
          },
          {
            id: "dir-billing",
            name: "billing",
            path: "app/api/billing",
            type: "folder",
            children: [
              {
                id: "file-billing-route",
                name: "route.ts",
                path: "app/api/billing/route.ts",
                type: "file",
              },
            ],
          },
          {
            id: "dir-webhooks",
            name: "webhooks",
            path: "app/api/webhooks",
            type: "folder",
            children: [
              {
                id: "file-webhooks-route",
                name: "route.ts",
                path: "app/api/webhooks/route.ts",
                type: "file",
              },
            ],
          },
          {
            id: "dir-telemetry",
            name: "telemetry",
            path: "app/api/telemetry",
            type: "folder",
            children: [
              {
                id: "file-telemetry-route",
                name: "route.ts",
                path: "app/api/telemetry/route.ts",
                type: "file",
              },
            ],
          },
        ],
      },
      {
        id: "dir-connect",
        name: "connect",
        path: "app/connect",
        type: "folder",
        children: [
          {
            id: "file-connect-page",
            name: "page.tsx",
            path: "app/connect/page.tsx",
            type: "file",
          },
        ],
      },
      {
        id: "file-layout",
        name: "layout.tsx",
        path: "app/layout.tsx",
        type: "file",
      },
      {
        id: "file-not-found",
        name: "not-found.tsx",
        path: "app/not-found.tsx",
        type: "file",
      },
      {
        id: "file-page",
        name: "page.tsx",
        path: "app/page.tsx",
        type: "file",
      },
    ],
  },
  {
    id: "dir-lib",
    name: "lib",
    path: "lib",
    type: "folder",
    children: [
      {
        id: "dir-lib-auth",
        name: "auth",
        path: "lib/auth",
        type: "folder",
        children: [
          {
            id: "file-session-guard",
            name: "session-guard.ts",
            path: "lib/auth/session-guard.ts",
            type: "file",
            hasDeprecation: true,
            deprecatedCount: 1,
          },
          {
            id: "file-token-vault",
            name: "token-vault.ts",
            path: "lib/auth/token-vault.ts",
            type: "file",
          },
          {
            id: "file-rbac-policy",
            name: "rbac-policy.ts",
            path: "lib/auth/rbac-policy.ts",
            type: "file",
          },
        ],
      },
      {
        id: "dir-lib-services",
        name: "services",
        path: "lib/services",
        type: "folder",
        children: [
          {
            id: "file-stream-broker",
            name: "stream-broker.ts",
            path: "lib/services/stream-broker.ts",
            type: "file",
          },
          {
            id: "file-rate-limiter",
            name: "rate-limiter.ts",
            path: "lib/services/rate-limiter.ts",
            type: "file",
          },
        ],
      },
    ],
  },
  {
    id: "dir-components",
    name: "components",
    path: "components",
    type: "folder",
    children: [
      {
        id: "file-stream-hud",
        name: "stream-hud.tsx",
        path: "components/stream-hud.tsx",
        type: "file",
      },
      {
        id: "file-theme-provider",
        name: "theme-provider.tsx",
        path: "components/theme-provider.tsx",
        type: "file",
      },
    ],
  },
  {
    id: "file-next-config",
    name: "next.config.ts",
    path: "next.config.ts",
    type: "file",
  },
];

const AUDIT_CONCLUSION_TEXT =
  "The gateway tier of veridian-labs/nova-edge-gateway contained synchronous Next.js 14 request parameter reads and legacy cookie lookups. Applying the synthesized async codemods and fallback circuit breaker brings repository health from 76% to 98% with zero upstream caller regressions.";

const CONCLUSION_WORDS = AUDIT_CONCLUSION_TEXT.split(" ");

// Helper: checks if any descendant file in a folder is currently inspected by AI
function hasReviewedDescendant(
  node: DemoFileNode,
  reviewedFiles: string[],
): boolean {
  if (reviewedFiles.length === 0) return false;
  if (node.type === "file") {
    return reviewedFiles.includes(node.path);
  }
  return Boolean(
    node.children?.some((child) => hasReviewedDescendant(child, reviewedFiles)),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export function CodebaseMapShowcase() {
  // Refs for pixel-accurate DOM cursor targeting
  const containerRef = React.useRef<HTMLDivElement>(null);
  const nodeRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const folderRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const fileRefs = React.useRef<Record<string, HTMLDivElement | null>>({});
  const inspectorCloseRef = React.useRef<HTMLButtonElement>(null);
  const graphTabBtnRef = React.useRef<HTMLButtonElement>(null);
  const filesTabBtnRef = React.useRef<HTMLButtonElement>(null);
  const fileTreeScrollRef = React.useRef<HTMLDivElement>(null);
  const chatScrollRef = React.useRef<HTMLDivElement>(null);
  const chatInputRef = React.useRef<HTMLDivElement>(null);
  const chatSendBtnRef = React.useRef<HTMLButtonElement>(null);
  const thinkingToggleRef = React.useRef<HTMLButtonElement>(null);
  const swarmTab2Ref = React.useRef<HTMLButtonElement>(null);
  const copyBtnRef = React.useRef<HTMLButtonElement>(null);
  const speakBtnRef = React.useRef<HTMLButtonElement>(null);
  const newChatBtnRef = React.useRef<HTMLButtonElement>(null);

  // Center Stage State
  const [centerTab, setCenterTab] = React.useState<CenterTab>("graph");
  const [graphFilter, setGraphFilter] = React.useState<GraphFilter>("all");
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(
    null,
  );
  const [reviewedFiles, setReviewedFiles] = React.useState<string[]>([]);
  const [orbitYaw, setOrbitYaw] = React.useState(0);
  const [orbitPitch, setOrbitPitch] = React.useState(0.08);
  const [isLegendOpen, setIsLegendOpen] = React.useState(false);

  // File Tree State (real expand/collapse folders + selected file)
  const [expandedFolders, setExpandedFolders] = React.useState<string[]>([
    "app",
    "app/api",
    "app/connect",
    "lib",
    "components",
  ]);
  const [selectedFilePath, setSelectedFilePath] = React.useState<string | null>(
    null,
  );

  // Right Archaeologist Sidebar State (1:1 AiChatSidebar)
  const [hasConversation, setHasConversation] = React.useState(false);
  const [typedQuery, setTypedQuery] = React.useState("");
  const [isInputFocused, setIsInputFocused] = React.useState(false);
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [thinkingSec, setThinkingSec] = React.useState(0);
  const [completedDuration, setCompletedDuration] = React.useState<
    number | undefined
  >(undefined);
  const [isAccordionOpen, setIsAccordionOpen] = React.useState(false);
  const [toolCalls, setToolCalls] = React.useState<DemoToolCall[]>([]);

  // SwarmTabs progressive streaming state
  const [visibleSwarmTabs, setVisibleSwarmTabs] = React.useState<
    Array<"ast" | "blast">
  >([]);
  const [activeSwarmTab, setActiveSwarmTab] = React.useState<"ast" | "blast">(
    "ast",
  );
  const [astStreamStage, setAstStreamStage] = React.useState(0); // 0..3
  const [blastStreamStage, setBlastStreamStage] = React.useState(0); // 0..2
  const [conclusionWordsCount, setConclusionWordsCount] = React.useState(0);
  const [showScrollBottom, setShowScrollBottom] = React.useState(false);
  const [copiedSummary, setCopiedSummary] = React.useState(false);
  const [isSpeaking, setIsSpeaking] = React.useState(false);

  // Virtual Cursor State
  const [cursorPos, setCursorPos] = React.useState({ x: 38, y: 42 });
  const [isClicking, setIsClicking] = React.useState(false);
  const [cursorLabel, setCursorLabel] = React.useState<string | undefined>(
    undefined,
  );

  // Subtle continuous 3D orbit drift when viewing the Architecture Graph
  React.useEffect(() => {
    let rafId: number;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setOrbitYaw((prev) => (prev + dt * 0.14) % (Math.PI * 2));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Thinking elapsed counter while streaming
  React.useEffect(() => {
    if (!isStreaming) return;
    const id = setInterval(() => {
      setThinkingSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [isStreaming]);

  // DOM-calibrated cursor mover
  const moveCursorToEl = React.useCallback(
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

  const handleChatScrollCheck = React.useCallback(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    const isFar = el.scrollHeight - el.scrollTop - el.clientHeight > 60;
    setShowScrollBottom((prev) => (prev !== isFar ? isFar : prev));
  }, []);

  // ───────────────────────────────────────────────────────────────────────────
  // MASTER FIXED ANIMATION CHOREOGRAPHY LOOP (Zero User Pause, Perpetual)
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

    const smoothScroll = (
      el: HTMLElement | null,
      targetTop: number,
      durationMs = 850,
      onTick?: () => void,
    ) =>
      new Promise<void>((resolve) => {
        if (!el || cancelled) {
          resolve();
          return;
        }
        const startTop = el.scrollTop;
        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        const clamped = Math.max(0, Math.min(maxScroll, targetTop));
        const delta = clamped - startTop;
        const start = performance.now();

        const step = (now: number) => {
          if (cancelled) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - start) / durationMs);
          const eased =
            t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          el.scrollTop = startTop + delta * eased;
          onTick?.();
          if (t < 1) {
            rafIds.push(requestAnimationFrame(step));
          } else {
            resolve();
          }
        };
        rafIds.push(requestAnimationFrame(step));
      });

    const resetState = () => {
      setCenterTab("graph");
      setGraphFilter("all");
      setSelectedNodeId(null);
      setReviewedFiles([]);
      setIsLegendOpen(false);
      setExpandedFolders([
        "app",
        "app/api",
        "app/connect",
        "lib",
        "components",
      ]);
      setSelectedFilePath(null);
      setHasConversation(false);
      setTypedQuery("");
      setIsInputFocused(false);
      setIsStreaming(false);
      setThinkingSec(0);
      setCompletedDuration(undefined);
      setIsAccordionOpen(false);
      setToolCalls([]);
      setVisibleSwarmTabs([]);
      setActiveSwarmTab("ast");
      setAstStreamStage(0);
      setBlastStreamStage(0);
      setConclusionWordsCount(0);
      setShowScrollBottom(false);
      setCopiedSummary(false);
      setIsSpeaking(false);
      setCursorLabel(undefined);
    };

    const runLoop = async () => {
      while (!cancelled) {
        resetState();
        await sleep(700);
        if (cancelled) break;

        // ── 1. Inspect a 3D node on the Architecture Graph (Matches Screenshot 7) ──
        moveCursorToEl(
          nodeRefs.current["app-layout"],
          0.5,
          0.5,
          "Inspecting app/layout.tsx",
        );
        await sleep(750);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;
        setSelectedNodeId("app-layout");
        await sleep(1100);
        if (cancelled) break;

        // Close node inspector modal via exact X button
        moveCursorToEl(
          inspectorCloseRef.current,
          0.5,
          0.5,
          "Closing inspector",
        );
        await sleep(600);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;
        setSelectedNodeId(null);
        await sleep(350);
        if (cancelled) break;

        // ── 2. Move cursor to Floating Input in Right AI Sidebar -> Type -> Send ──
        moveCursorToEl(
          chatInputRef.current,
          0.35,
          0.5,
          "Asking AI Archaeologist",
        );
        await sleep(700);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;
        setIsInputFocused(true);
        setCursorLabel("Typing codebase query...");

        for (let i = 3; i <= DEMO_PROMPT.length; i += 3) {
          if (cancelled) break;
          setTypedQuery(DEMO_PROMPT.slice(0, i));
          await sleep(24);
        }
        if (cancelled) break;
        setTypedQuery(DEMO_PROMPT);
        await sleep(300);
        if (cancelled) break;

        moveCursorToEl(chatSendBtnRef.current, 0.5, 0.5, "Dispatching query");
        await sleep(550);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;

        // ── 3. Instant User Bubble + Thinking Counter Starts ──
        setTypedQuery("");
        setIsInputFocused(false);
        setHasConversation(true);
        setIsStreaming(true);
        setThinkingSec(1);
        setCursorLabel(undefined);
        await sleep(1100);
        if (cancelled) break;

        // ── 4. Live Tools Start + Real-Time 3D Graph Highlighting! ──
        // Tool 1 inspects app/api/gateway/route.ts -> Graph immediately spotlights & pulses it!
        setToolCalls([
          {
            id: "tc-1",
            summary: "Inspecting AST symbols in app/api/gateway/route.ts...",
            icon: "code",
            status: "calling",
            files: ["app/api/gateway/route.ts"],
          },
        ]);
        setReviewedFiles(["app/api/gateway/route.ts"]);
        await sleep(400);
        if (cancelled) break;

        // Expand Thinking Accordion
        moveCursorToEl(
          thinkingToggleRef.current,
          0.5,
          0.5,
          "Expanding tool trace",
        );
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setIsAccordionOpen(true);
        await sleep(600);
        if (cancelled) break;

        // Tool 2 inspects lib/auth/session-guard.ts in parallel -> Both nodes pulse crimson in 3D!
        setToolCalls([
          {
            id: "tc-1",
            summary:
              "Flagged 2 deprecated Next.js 16 patterns in app/api/gateway/route.ts.",
            icon: "code",
            status: "done",
            files: ["app/api/gateway/route.ts"],
          },
          {
            id: "tc-2",
            summary:
              "Tracing upstream auth callers in lib/auth/session-guard.ts...",
            icon: "network",
            status: "calling",
            files: ["lib/auth/session-guard.ts"],
          },
        ]);
        setReviewedFiles([
          "app/api/gateway/route.ts",
          "lib/auth/session-guard.ts",
        ]);
        await sleep(950);
        if (cancelled) break;

        // ── 5. Tab 1 Starts Streaming + Switch to Code Files to see Glowing AI Inspection ──
        setVisibleSwarmTabs(["ast"]);
        setActiveSwarmTab("ast");
        setAstStreamStage(1);

        moveCursorToEl(
          filesTabBtnRef.current,
          0.5,
          0.5,
          "Viewing live AI file highlights",
        );
        await sleep(650);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;
        setCenterTab("files");
        await sleep(650);
        if (cancelled) break;

        // Tab 2 starts streaming in background while viewing glowing files!
        setVisibleSwarmTabs(["ast", "blast"]);
        setAstStreamStage(2);
        setBlastStreamStage(1);
        setToolCalls((prev) => [
          ...prev.map((t) =>
            t.id === "tc-2"
              ? {
                  ...t,
                  summary:
                    "Mapped 14 upstream auth callers for lib/auth/session-guard.ts.",
                  status: "done" as const,
                }
              : t,
          ),
          {
            id: "tc-3",
            summary: "Synthesizing async route & fallback hardening patches...",
            icon: "pull",
            status: "calling",
            files: ["app/api/gateway/route.ts", "lib/auth/session-guard.ts"],
          },
        ]);

        // Demonstrate real folder expand + file selection in Code Files (Matches Screenshot 8)
        moveCursorToEl(
          folderRefs.current["app/api/auth"],
          0.25,
          0.5,
          "Expanding app/api/auth",
        );
        await sleep(550);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setExpandedFolders((prev) =>
          prev.includes("app/api/auth") ? prev : [...prev, "app/api/auth"],
        );
        await sleep(550);
        if (cancelled) break;

        // Click layout.tsx to show selected file row highlight
        moveCursorToEl(
          fileRefs.current["app/layout.tsx"],
          0.25,
          0.5,
          "Selecting app/layout.tsx",
        );
        await sleep(550);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setSelectedFilePath("app/layout.tsx");

        // Scroll file tree smoothly to show lib/auth/session-guard.ts glowing crimson with "AI Inspecting"
        await smoothScroll(fileTreeScrollRef.current, 240, 850);
        if (cancelled) break;
        await sleep(800);
        if (cancelled) break;

        // ── 6. Return to Architecture Graph & Stream Bottom of Tab 1 in Sidebar ──
        moveCursorToEl(
          graphTabBtnRef.current,
          0.5,
          0.5,
          "Returning to 3D Architecture Graph",
        );
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setCenterTab("graph");
        setSelectedFilePath(null);

        // Stream bottom section of Tab 1 + Audit Conclusion in right sidebar
        setAstStreamStage(3);
        setBlastStreamStage(2);
        setToolCalls((prev) =>
          prev.map((t) =>
            t.id === "tc-3"
              ? {
                  ...t,
                  summary:
                    "Hardening roadmap verified: 76% -> 98% projected health.",
                  status: "done" as const,
                }
              : t,
          ),
        );

        moveCursorToEl(
          chatScrollRef.current,
          0.5,
          0.52,
          "Scrolling Tab 1 roadmap",
        );
        await smoothScroll(
          chatScrollRef.current,
          9999,
          900,
          handleChatScrollCheck,
        );
        if (cancelled) break;

        // Word-by-word conclusion stream
        for (let w = 4; w <= CONCLUSION_WORDS.length; w += 4) {
          if (cancelled) break;
          setConclusionWordsCount(w);
          await sleep(65);
        }
        if (cancelled) break;
        setConclusionWordsCount(CONCLUSION_WORDS.length);
        await sleep(700);
        if (cancelled) break;

        // ── 7. Scroll Up in Sidebar -> Switch to Tab 2 -> Scroll Down -> Complete ──
        moveCursorToEl(
          chatScrollRef.current,
          0.5,
          0.35,
          "Scrolling up to Swarm Tabs",
        );
        await smoothScroll(
          chatScrollRef.current,
          0,
          800,
          handleChatScrollCheck,
        );
        if (cancelled) break;
        await sleep(300);
        if (cancelled) break;

        moveCursorToEl(
          swarmTab2Ref.current,
          0.5,
          0.5,
          "Switching to Blast Radius tab",
        );
        await sleep(550);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setActiveSwarmTab("blast");
        await sleep(400);
        if (cancelled) break;

        // Complete streaming & scroll down to show Copy & Speak buttons
        setIsStreaming(false);
        setCompletedDuration(18);
        moveCursorToEl(
          chatScrollRef.current,
          0.5,
          0.56,
          "Reviewing completed report",
        );
        await smoothScroll(
          chatScrollRef.current,
          9999,
          850,
          handleChatScrollCheck,
        );
        if (cancelled) break;
        await sleep(450);
        if (cancelled) break;

        // ── 8. Click Copy & Speak Actions, then + New Conversation to Repeat ──
        if (moveCursorToEl(copyBtnRef.current, 0.5, 0.5, "Copying roadmap")) {
          await sleep(550);
          if (cancelled) break;
          await triggerClick();
          if (cancelled) break;
          setCopiedSummary(true);
          await sleep(650);
          if (cancelled) break;
        }

        if (moveCursorToEl(speakBtnRef.current, 0.5, 0.5, "Read aloud")) {
          await sleep(500);
          if (cancelled) break;
          await triggerClick();
          if (cancelled) break;
          setIsSpeaking(true);
          await sleep(850);
          if (cancelled) break;
          setIsSpeaking(false);
          setCopiedSummary(false);
        }

        // Click '+' New Conversation icon in Archaeologist top header
        moveCursorToEl(
          newChatBtnRef.current,
          0.5,
          0.5,
          "Starting new Archaeologist thread",
        );
        await sleep(700);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        await sleep(350);
      }
    };

    runLoop();

    return () => {
      cancelled = true;
      rafIds.forEach(cancelAnimationFrame);
    };
  }, [moveCursorToEl, handleChatScrollCheck]);

  // ───────────────────────────────────────────────────────────────────────────
  // 3D PERSPECTIVE PROJECTION & SPOTLIGHT LOGIC (Mirrors ArchitectureNodeGraph)
  // ───────────────────────────────────────────────────────────────────────────
  const adjacencyMap = React.useMemo(() => {
    const map = new Map<string, Set<string>>();
    GRAPH_EDGES.forEach((e) => {
      if (!map.has(e.source)) map.set(e.source, new Set());
      if (!map.has(e.target)) map.set(e.target, new Set());
      map.get(e.source)!.add(e.target);
      map.get(e.target)!.add(e.source);
    });
    return map;
  }, []);

  const projectedNodes = React.useMemo(() => {
    const cosY = Math.cos(orbitYaw);
    const sinY = Math.sin(orbitYaw);
    const cosP = Math.cos(orbitPitch);
    const sinP = Math.sin(orbitPitch);
    const focal = 520;

    return GRAPH_NODES.map((n) => {
      // Y-axis orbit rotation + slight X-axis tilt
      const rx = n.x * cosY - n.z * sinY;
      const rz1 = n.x * sinY + n.z * cosY;
      const ry = n.y * cosP - rz1 * sinP;
      const rz = n.y * sinP + rz1 * cosP;

      const perspective = focal / (focal + rz + 120);
      const sx = 50 + (rx * perspective) / 4.4;
      const sy = 50 + (ry * perspective) / 3.4;

      return {
        ...n,
        sx,
        sy,
        depth: rz,
        projectedSize: n.size * perspective,
      };
    }).sort((a, b) => b.depth - a.depth);
  }, [orbitYaw, orbitPitch]);

  const projectedMap = React.useMemo(() => {
    const m = new Map<string, (typeof projectedNodes)[number]>();
    projectedNodes.forEach((n) => m.set(n.id, n));
    return m;
  }, [projectedNodes]);

  // Spotlight active focus IDs (selected node OR AI reviewedFiles)
  const reviewedNodeIds = React.useMemo(() => {
    const set = new Set<string>();
    GRAPH_NODES.forEach((n) => {
      if (reviewedFiles.includes(n.path)) set.add(n.id);
    });
    return set;
  }, [reviewedFiles]);

  const activeFocusIds = React.useMemo(() => {
    const set = new Set<string>(reviewedNodeIds);
    if (selectedNodeId) set.add(selectedNodeId);
    return set;
  }, [reviewedNodeIds, selectedNodeId]);

  const hasSpotlight = activeFocusIds.size > 0;
  const connectedToFocus = React.useMemo(() => {
    const set = new Set<string>();
    activeFocusIds.forEach((id) => {
      adjacencyMap.get(id)?.forEach((nb) => set.add(nb));
    });
    return set;
  }, [activeFocusIds, adjacencyMap]);

  const selectedNodeObj = React.useMemo(
    () => GRAPH_NODES.find((n) => n.id === selectedNodeId) || null,
    [selectedNodeId],
  );

  const formattedSec = thinkingSec < 10 ? `0${thinkingSec}` : `${thinkingSec}`;
  const hasTools = toolCalls.length > 0;
  const thinkingHeader = isStreaming
    ? `Thinking... ${thinkingSec > 0 ? `(${formattedSec}s)` : ""}`
    : completedDuration !== undefined
      ? `Thought for ${completedDuration}s`
      : "Thought";

  // Recursive Tree Renderer (1:1 mirror of CodebaseFileTree.tsx)
  const renderFileTree = (items: DemoFileNode[], depth = 0) =>
    items.map((node) => {
      const isFolder = node.type === "folder";
      const isSelected = !isFolder && selectedFilePath === node.path;
      const isActivelyReviewed = !isFolder && reviewedFiles.includes(node.path);
      const hasReviewedChild =
        isFolder && hasReviewedDescendant(node, reviewedFiles);
      const isOpen =
        isFolder && (expandedFolders.includes(node.path) || hasReviewedChild);

      return (
        <div key={node.id} className="space-y-0.5">
          <div
            ref={(el) => {
              if (isFolder) folderRefs.current[node.path] = el;
              else fileRefs.current[node.path] = el;
            }}
            style={{ paddingLeft: `${depth * 18 + 8}px` }}
            className={cn(
              "flex items-center justify-between py-1.5 pr-3 rounded-lg text-xs font-mono transition-all",
              isSelected
                ? "bg-[#1F0E20] text-white border border-[#FF2A5F]/40"
                : isActivelyReviewed
                  ? "bg-[#FF2A5F]/10 border border-[#FF2A5F]/35 shadow-[0_0_16px_rgba(255,42,95,0.2)]"
                  : "text-zinc-300 border border-transparent",
            )}
          >
            <div className="flex items-center gap-2 min-w-0">
              {isFolder ? (
                <span className="text-zinc-500">
                  {isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </span>
              ) : (
                <span className="w-3.5" />
              )}

              {isFolder ? (
                isOpen ? (
                  <FolderOpen className="h-4 w-4 text-[#F59E0B] shrink-0" />
                ) : (
                  <Folder className="h-4 w-4 text-[#F59E0B] shrink-0" />
                )
              ) : (
                <FileCode
                  className={cn(
                    "h-4 w-4 shrink-0 transition-all",
                    isActivelyReviewed
                      ? "text-[#FF2A5F] drop-shadow-[0_0_6px_rgba(255,42,95,0.9)]"
                      : "text-zinc-400",
                  )}
                />
              )}

              <span
                className={cn(
                  "truncate transition-all",
                  isActivelyReviewed
                    ? "text-[#FF2A5F] font-bold drop-shadow-[0_0_8px_rgba(255,42,95,0.9)]"
                    : hasReviewedChild
                      ? "text-[#FF6B8E] font-semibold"
                      : "",
                )}
              >
                {node.name}
              </span>

              {isActivelyReviewed && (
                <span className="inline-flex items-center gap-1 rounded bg-[#FF2A5F]/20 border border-[#FF2A5F]/45 px-1.5 py-0.5 text-[10px] text-[#FF2A5F] font-mono shadow-[0_0_10px_rgba(255,42,95,0.45)] animate-pulse shrink-0">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#FF2A5F]" />
                  AI Inspecting
                </span>
              )}
            </div>

            {node.hasDeprecation && (
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF2A5F] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF2A5F]" />
                </span>
                {node.deprecatedCount && (
                  <span className="text-[10px] text-[#FF2A5F] font-mono">
                    {node.deprecatedCount} deprecation
                    {node.deprecatedCount > 1 ? "s" : ""}
                  </span>
                )}
              </div>
            )}
          </div>

          {isFolder && isOpen && node.children && (
            <div className="space-y-0.5">
              {renderFileTree(node.children, depth + 1)}
            </div>
          )}
        </div>
      );
    });

  return (
    <div className="relative mx-auto w-full max-w-6xl select-none">
      {/* Ambient Outer Crimson Glow */}
      <div className="pointer-events-none absolute -inset-1 rounded-3xl bg-gradient-to-r from-[#FF2A5F]/20 via-[#8A1834]/15 to-[#FF2A5F]/20 blur-2xl opacity-70" />

      {/* Pure Non-Interactive Animation Showcase Frame (Exact Phase 2 CodebaseMapCockpit) */}
      <div
        ref={containerRef}
        className="relative h-[580px] w-full rounded-3xl border border-border bg-background text-foreground shadow-2xl overflow-hidden font-sans flex pointer-events-none"
      >
        {/* Global Ambient Crimson Aura */}
        <div className="pointer-events-none absolute inset-0 z-0 bg-crimson-aura opacity-90" />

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

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* LEFT / CENTER STAGE: 3D GRAPH OR FILE TREE + REPO FOOTER           */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <main className="relative z-10 flex-1 flex flex-col h-full overflow-hidden min-w-0">
          <div className="flex-1 w-full h-full relative overflow-hidden bg-transparent">
            {/* Top-Right Stacked Vertical View Switcher (Exact CodebaseMapCockpit.tsx) */}
            <div className="absolute top-4 right-4 z-20 flex flex-col gap-1.5 p-1 rounded-xl border border-border/70 bg-card/90 backdrop-blur shadow-lg">
              <button
                ref={graphTabBtnRef}
                type="button"
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                  centerTab === "graph"
                    ? "bg-crimson text-white shadow-crimson-glow font-bold"
                    : "text-muted-foreground",
                )}
              >
                <Network className="h-3.5 w-3.5" />
                <span>Architecture Graph</span>
              </button>

              <button
                ref={filesTabBtnRef}
                type="button"
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                  centerTab === "files"
                    ? "bg-crimson text-white shadow-crimson-glow font-bold"
                    : "text-muted-foreground",
                )}
              >
                <FileCode className="h-3.5 w-3.5" />
                <span>Code Files</span>
              </button>
            </div>

            {centerTab === "graph" ? (
              /* ═════════════════════════════════════════════════════════════ */
              /* TAB 1: 3D ARCHITECTURE NODE GRAPH (Exact ArchitectureNodeGraph)*/
              /* ═════════════════════════════════════════════════════════════ */
              <div
                className="relative w-full h-full flex-1 overflow-hidden bg-transparent"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 50% 50%, rgba(255, 42, 95, 0.07) 0%, transparent 60%), radial-gradient(#261829 1.2px, transparent 1.2px)",
                  backgroundSize: "100% 100%, 28px 28px",
                }}
              >
                {/* Top-Left Category Pills (Exact title-case separate pills) */}
                <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2 max-w-[calc(100%-220px)]">
                  <div className="h-8 w-8 flex items-center justify-center rounded-xl border border-[#28192D] bg-[#140D18]/90 text-zinc-400 backdrop-blur shadow-sm shrink-0">
                    <ArrowLeft className="h-4 w-4" />
                  </div>

                  {[
                    { key: "all" as const, label: "All Nodes" },
                    { key: "deprecated" as const, label: "Deprecated Only" },
                    { key: "routes" as const, label: "Controllers & Routes" },
                    { key: "config" as const, label: "Root Configs" },
                  ].map((btn) => (
                    <div
                      key={btn.key}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-[11px] font-mono transition-all",
                        graphFilter === btn.key
                          ? "bg-[#FF2A5F] text-white shadow-[0_0_12px_rgba(255,42,95,0.4)]"
                          : "border border-[#28192D] bg-[#140D18]/90 text-zinc-400 backdrop-blur",
                      )}
                    >
                      {btn.label}
                    </div>
                  ))}
                </div>

                {/* 3D Projected Edges & Specular Sphere Nodes */}
                <div className="absolute inset-0">
                  <svg className="absolute inset-0 w-full h-full">
                    {GRAPH_EDGES.map((e, idx) => {
                      const src = projectedMap.get(e.source);
                      const tgt = projectedMap.get(e.target);
                      if (!src || !tgt) return null;

                      const isConnectedToActive =
                        hasSpotlight &&
                        (activeFocusIds.has(e.source) ||
                          activeFocusIds.has(e.target));
                      const isDimmed = hasSpotlight && !isConnectedToActive;

                      const strokeColor = isConnectedToActive
                        ? "#FF2A5F"
                        : src.communityColor;
                      const strokeOpacity = isConnectedToActive
                        ? 0.92
                        : isDimmed
                          ? 0.06
                          : 0.32;

                      return (
                        <line
                          key={idx}
                          x1={`${src.sx}%`}
                          y1={`${src.sy}%`}
                          x2={`${tgt.sx}%`}
                          y2={`${tgt.sy}%`}
                          stroke={strokeColor}
                          strokeWidth={isConnectedToActive ? 1.7 : 1}
                          strokeOpacity={strokeOpacity}
                        />
                      );
                    })}
                  </svg>

                  {/* Specular 3D Nodes */}
                  {projectedNodes.map((node) => {
                    const isSelected = selectedNodeId === node.id;
                    const isActivelyReviewed = reviewedNodeIds.has(node.id);
                    const isFocused = isSelected || isActivelyReviewed;
                    const isNeighbor = connectedToFocus.has(node.id);
                    const isDimmed = hasSpotlight && !isFocused && !isNeighbor;
                    const isDeprecated = node.category === "deprecated";

                    const baseColor = isDeprecated
                      ? "#FC5C65"
                      : node.communityColor;
                    const scale = isSelected
                      ? 1.35
                      : isActivelyReviewed
                        ? 1.3
                        : 1;
                    const diameter = Math.max(
                      10,
                      node.projectedSize * 1.45 * scale,
                    );

                    return (
                      <div
                        key={node.id}
                        ref={(el) => {
                          nodeRefs.current[node.id] = el;
                        }}
                        style={{
                          left: `${node.sx}%`,
                          top: `${node.sy}%`,
                          width: `${diameter}px`,
                          height: `${diameter}px`,
                          opacity: isDimmed ? 0.16 : 1,
                          background: `radial-gradient(circle at 32% 28%, #ffffff 0%, ${baseColor} 45%, #120918 100%)`,
                          boxShadow: isFocused
                            ? `0 0 24px ${isActivelyReviewed ? "#FF2A5F" : baseColor}`
                            : isDeprecated
                              ? "0 0 16px rgba(252,92,101,0.75)"
                              : `0 0 12px ${baseColor}88`,
                        }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-300"
                      >
                        {/* Pulsing Crimson Halo Ring for AI-Reviewed or Deprecated Nodes */}
                        {(isDeprecated || isActivelyReviewed) && !isDimmed && (
                          <div
                            className={cn(
                              "absolute -inset-2 rounded-full border-2 animate-ping",
                              isActivelyReviewed
                                ? "border-[#FF2A5F]"
                                : "border-[#FC5C65]/70",
                            )}
                            style={{ animationDuration: "2.2s" }}
                          />
                        )}
                        {isActivelyReviewed && (
                          <div className="absolute -inset-1.5 rounded-full border border-[#FF2A5F] shadow-[0_0_16px_#FF2A5F]" />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Floating Selected Node Inspector Card (Exact ArchitectureNodeGraph.tsx / Screenshot 7) */}
                <AnimatePresence>
                  {selectedNodeObj && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.94, y: 6 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.94, y: 6 }}
                      transition={{ duration: 0.16 }}
                      className="absolute top-1/2 -translate-y-1/2 right-7 z-30 w-72 sm:w-80 rounded-2xl border border-[#28192D] bg-[#140D18]/95 backdrop-blur-xl p-4 shadow-[0_0_35px_rgba(0,0,0,0.85)] space-y-3.5 text-left"
                    >
                      <div className="flex items-start justify-between gap-2 border-b border-[#261829] pb-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: selectedNodeObj.communityColor,
                              }}
                            />
                            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 truncate">
                              {selectedNodeObj.community}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-white truncate">
                            {selectedNodeObj.name}
                          </h4>
                          <p className="text-[11px] font-mono text-zinc-400 truncate mt-0.5">
                            {selectedNodeObj.path}
                          </p>
                        </div>

                        <button
                          ref={inspectorCloseRef}
                          type="button"
                          className="p-1 rounded-lg text-zinc-500"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                        <div className="rounded-lg border border-[#261829] bg-[#0E0812] p-2 space-y-0.5">
                          <span className="text-zinc-500 text-[10px]">
                            CATEGORY
                          </span>
                          <p className="font-semibold text-zinc-200 capitalize">
                            {selectedNodeObj.category}
                          </p>
                        </div>
                        <div className="rounded-lg border border-[#261829] bg-[#0E0812] p-2 space-y-0.5">
                          <span className="text-zinc-500 text-[10px]">
                            COORDINATES
                          </span>
                          <p className="font-semibold text-zinc-200 text-[10px]">
                            {selectedNodeObj.x}, {Math.abs(selectedNodeObj.y)},{" "}
                            {-selectedNodeObj.z}
                          </p>
                        </div>
                      </div>

                      {selectedNodeObj.deprecatedSymbol && (
                        <div className="rounded-xl border border-red-500/30 bg-red-950/20 p-2.5 flex items-start gap-2 text-xs text-red-400 font-mono">
                          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#FC5C65]" />
                          <div className="min-w-0">
                            <span className="font-bold text-white block">
                              AST Syntax Violation
                            </span>
                            <span className="text-[10.5px] truncate block text-[#FC5C65]">
                              {selectedNodeObj.deprecatedSymbol}
                              {selectedNodeObj.line
                                ? ` (Line ${selectedNodeObj.line})`
                                : ""}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] text-xs font-bold text-white shadow-[0_0_15px_rgba(255,42,95,0.35)]">
                        <span>Send to Migration Studio</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Bottom-Left 3D Legend (Exact ArchitectureNodeGraph.tsx) */}
                <div className="absolute bottom-4 left-4 z-20 w-48 rounded-xl border border-[#28192D] bg-[#140D18]/95 backdrop-blur shadow-xl overflow-hidden">
                  <div className="w-full flex items-center justify-between px-3 py-2 text-xs font-mono text-zinc-300">
                    <div className="flex items-center gap-2">
                      <Layers className="h-3.5 w-3.5 text-[#5B8FF9]" />
                      <span className="font-bold">Legend</span>
                    </div>
                    {isLegendOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 -rotate-90 text-zinc-400" />
                    )}
                  </div>
                </div>

                {/* Bottom-Center Navigation Instruction Badge */}
                <div className="hidden sm:inline-flex absolute bottom-4 left-1/2 -translate-x-1/2 z-10 items-center gap-2 px-3 py-1 rounded-full border border-[#28192D] bg-[#140D18]/80 backdrop-blur text-[10px] font-mono text-zinc-400 whitespace-nowrap">
                  <span>Left Click: Orbit</span>
                  <span>•</span>
                  <span>Right Click: Pan</span>
                  <span>•</span>
                  <span>Scroll: Zoom</span>
                </div>

                {/* Bottom-Right Zoom & Reset Controls (Exact ZoomIn / ZoomOut / RotateCcw) */}
                <div className="absolute bottom-4 right-4 z-20 flex items-center gap-1.5 p-1 rounded-xl border border-[#28192D] bg-[#140D18]/90 backdrop-blur shadow-lg">
                  <div className="p-1.5 rounded-lg text-zinc-400">
                    <ZoomIn className="h-4 w-4" />
                  </div>
                  <div className="p-1.5 rounded-lg text-zinc-400">
                    <ZoomOut className="h-4 w-4" />
                  </div>
                  <div className="p-1.5 rounded-lg text-zinc-400">
                    <RotateCcw className="h-3.5 w-3.5" />
                  </div>
                </div>
              </div>
            ) : (
              /* ═════════════════════════════════════════════════════════════ */
              /* TAB 2: REAL CODE FILES TREE (Exact CodebaseFileTree.tsx)      */
              /* ═════════════════════════════════════════════════════════════ */
              <div className="w-full h-full flex-1 flex flex-col bg-transparent overflow-hidden">
                {/* Top Controls Row */}
                <div className="p-4 border-b border-[#261829] shrink-0 flex items-center gap-3 pr-48">
                  <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl border border-[#28192D] bg-[#140D18] text-zinc-400 shadow-sm">
                    <ArrowLeft className="h-4 w-4" />
                  </div>

                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                    <div className="w-full h-10 rounded-xl border border-[#28192D] bg-[#140D18] pl-10 pr-4 text-xs text-zinc-500 flex items-center truncate">
                      Search files and directories (e.g. page.tsx, auth.ts)...
                    </div>
                  </div>
                </div>

                {/* Recursive Accordion File Tree */}
                <div
                  ref={fileTreeScrollRef}
                  className="flex-1 overflow-y-auto p-4 space-y-1 scrollbar-thin"
                >
                  {renderFileTree(FILE_TREE, 0)}
                </div>
              </div>
            )}
          </div>

          {/* DEDICATED REPOSITORY FOOTER (Exact CodebaseMapCockpit.tsx) */}
          <div className="min-h-11 border-t border-border/70 bg-card/90 backdrop-blur px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs font-mono shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <FolderGit2 className="h-3.5 w-3.5 text-crimson shrink-0" />
                <span className="font-bold text-foreground truncate">
                  {REPO_FULL_NAME}
                </span>
              </div>
              <span className="text-muted-foreground">•</span>
              <div className="flex items-center gap-1 text-muted-foreground">
                <GitBranch className="h-3 w-3 shrink-0" />
                <span>main</span>
              </div>
              <span className="text-muted-foreground hidden sm:inline">•</span>
              <span className="text-muted-foreground hidden sm:inline">
                TypeScript
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[11px] font-bold">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>76% Health</span>
              </div>

              <div className="hidden md:inline-flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>Sweeps: Scheduled</span>
              </div>
            </div>
          </div>
        </main>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* RIGHT AI ARCHAEOLOGIST SIDEBAR (Exact AiChatSidebar.tsx)           */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <aside className="relative z-20 hidden lg:flex w-[38%] min-w-[250px] border-l border-[#261829] bg-[#0E0812] h-full flex-col shrink-0">
          {/* Sticking Edge Collapse Tab on Left Border */}
          <div className="absolute -left-5 top-1/2 -translate-y-1/2 z-30 h-14 w-5 rounded-l-lg border border-r-0 border-[#28192D] bg-[#140D18] flex items-center justify-center shadow-[0_0_15px_rgba(0,0,0,0.7)]">
            <ChevronRight className="h-3.5 w-3.5 text-[#FF2A5F]" />
          </div>

          {/* Sidebar Header */}
          <div className="h-14 border-b border-[#261829] px-4 flex items-center justify-between shrink-0 bg-[#0E0812]/90 backdrop-blur">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2 w-2 rounded-full bg-[#FF2A5F] shadow-[0_0_8px_#FF2A5F] shrink-0" />
              <h2 className="text-xs font-bold text-white tracking-tight truncate">
                {REPO_NAME} Archaeologist
              </h2>
            </div>

            <div className="flex items-center gap-1.5 text-zinc-400">
              <div className="p-1.5 rounded-lg">
                <MessageSquare className="h-4 w-4" />
              </div>
              <button
                ref={newChatBtnRef}
                type="button"
                className="p-1.5 rounded-lg"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Chat Viewport + Floating Overlay Input */}
          <div className="relative flex-1 min-h-0">
            <div
              ref={chatScrollRef}
              onScroll={handleChatScrollCheck}
              className="h-full overflow-y-auto px-4 pt-4 pb-24 flex flex-col space-y-4 scrollbar-thin"
            >
              {!hasConversation ? (
                /* INITIAL EMPTY WELCOME STATE (Matches Screenshot 4 & 7) */
                <div className="flex-1 flex flex-col items-center justify-center text-center px-2 py-4 space-y-5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] shadow-[0_0_25px_rgba(255,42,95,0.35)]">
                    <Compass className="h-6 w-6" />
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="text-base font-extrabold tracking-tight text-white">
                      What codebase questions do you have?
                    </h3>
                    <p className="text-xs text-zinc-400 leading-relaxed font-sans max-w-[280px]">
                      Live source inspection, AST deprecation scans, dependency
                      blast radius, and migration PR synthesis.
                    </p>
                  </div>

                  {/* 3 Starter Chips (Exact AiChatSidebar Icons) */}
                  <div className="space-y-2 w-full pt-1">
                    {[
                      {
                        label: "Which files use deprecated APIs?",
                        icon: FileCode,
                      },
                      {
                        label: "Trace the auth dependency chain",
                        icon: Network,
                      },
                      {
                        label: "Synthesize Next.js 16 migration PR",
                        icon: GitPullRequest,
                      },
                    ].map((chip) => {
                      const Icon = chip.icon;
                      return (
                        <div
                          key={chip.label}
                          className="w-full p-2.5 rounded-xl border border-[#261829] bg-[#140D18] text-left flex items-center gap-2.5"
                        >
                          <Icon className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                          <span className="text-xs text-zinc-300 font-sans truncate">
                            {chip.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* ACTIVE STREAMING CONVERSATION THREAD */
                <div className="space-y-4">
                  {/* User Message Bubble */}
                  <div className="flex justify-end animate-in fade-in duration-150">
                    <div className="max-w-[88%] rounded-2xl rounded-tr-sm bg-[#1F0E20] border border-[#FF2A5F]/40 px-3.5 py-2 text-xs text-white shadow-[0_0_15px_rgba(255,42,95,0.15)] leading-relaxed font-sans">
                      <p className="whitespace-pre-wrap">{DEMO_PROMPT}</p>
                    </div>
                  </div>

                  {/* Assistant Turn */}
                  <div className="w-full space-y-2.5">
                    {/* 1. ThinkingAccordion */}
                    <div className="mb-1 select-none font-sans">
                      {isStreaming && !hasTools ? (
                        <div className="pt-0.5 pb-1">
                          <span className="thinking-text text-[13px] font-medium leading-relaxed inline-block">
                            {thinkingHeader}
                          </span>
                        </div>
                      ) : (
                        <>
                          <button
                            ref={thinkingToggleRef}
                            type="button"
                            className="inline-flex items-center gap-1.5 text-[13px] text-zinc-400 pt-0.5 pb-1"
                          >
                            <span
                              className={
                                isStreaming
                                  ? "thinking-text font-medium"
                                  : "text-zinc-400"
                              }
                            >
                              {thinkingHeader}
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
                                    initial={{ opacity: 0, x: -5 }}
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
                                    <span className="text-[11.5px] font-sans text-zinc-300 truncate">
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

                    {/* 2. SwarmTabs (Exact pill bar — Tab 2 only appears once it starts streaming) */}
                    {visibleSwarmTabs.length > 0 && (
                      <div className="w-full space-y-3 font-sans">
                        <div className="flex items-center gap-1.5 pb-1 pt-0.5 overflow-x-auto scrollbar-thin">
                          {visibleSwarmTabs.includes("ast") && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.9, x: -6 }}
                              animate={{ opacity: 1, scale: 1, x: 0 }}
                              className={cn(
                                "flex items-center gap-1.5 px-3 py-1 rounded-full text-xs whitespace-nowrap shrink-0 transition-all",
                                activeSwarmTab === "ast"
                                  ? "bg-[#FF2A5F] text-white font-bold shadow-[0_0_12px_rgba(255,42,95,0.35)]"
                                  : "text-zinc-400 bg-[#1A0F20] border border-[#2B1832]",
                              )}
                            >
                              <FileCode className="h-3.5 w-3.5" />
                              <span>AST: Route Audit</span>
                            </motion.div>
                          )}

                          {visibleSwarmTabs.includes("blast") && (
                            <motion.button
                              ref={swarmTab2Ref}
                              type="button"
                              initial={{ opacity: 0, scale: 0.9, x: -6 }}
                              animate={{ opacity: 1, scale: 1, x: 0 }}
                              className={cn(
                                "flex items-center gap-1.5 px-3 py-1 rounded-full text-xs whitespace-nowrap shrink-0 transition-all",
                                activeSwarmTab === "blast"
                                  ? "bg-[#FF2A5F] text-white font-bold shadow-[0_0_12px_rgba(255,42,95,0.35)]"
                                  : "text-zinc-400 bg-[#1A0F20] border border-[#2B1832]",
                              )}
                            >
                              <Network className="h-3.5 w-3.5" />
                              <span>Graph: Blast Radius</span>
                            </motion.button>
                          )}
                        </div>

                        {/* TAB 1: AST & HARDENING ROADMAP (Matches Screenshots 5 & 6) */}
                        {activeSwarmTab === "ast" && (
                          <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                            {astStreamStage >= 1 && (
                              <motion.div
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-1.5"
                              >
                                <div className="font-bold text-white">
                                  1. Asynchronous Gateway Bridge Integration:
                                </div>
                                <ul className="list-disc pl-4 space-y-1.5 marker:text-zinc-500">
                                  <li>
                                    Convert synchronous route parameter reads in{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#FF4D79]">
                                      app/api/gateway/route.ts
                                    </code>{" "}
                                    to explicit{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#FF4D79]">
                                      await context.params
                                    </code>{" "}
                                    and{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#FF4D79]">
                                      await headers()
                                    </code>
                                    .
                                  </li>
                                  <li>
                                    Pipe streamed responses via throttled{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#FF4D79]">
                                      stream-broker.ts
                                    </code>{" "}
                                    channels rate-limited to 1 flush per 750ms.
                                  </li>
                                </ul>
                              </motion.div>
                            )}

                            {astStreamStage >= 2 && (
                              <motion.div
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-1.5"
                              >
                                <div className="font-bold text-white">
                                  2. Async Session Cookie Enforcement:
                                </div>
                                <ul className="list-disc pl-4 space-y-1.5 marker:text-zinc-500">
                                  <li>
                                    Refactor{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#FF4D79]">
                                      lib/auth/session-guard.ts
                                    </code>{" "}
                                    so{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#FF4D79]">
                                      cookies()
                                    </code>{" "}
                                    is awaited before validating edge tokens.
                                  </li>
                                </ul>
                              </motion.div>
                            )}

                            {astStreamStage >= 3 && (
                              <motion.div
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-1.5"
                              >
                                <div className="font-bold text-white">
                                  3. Resilience &amp; Fallback Engine:
                                </div>
                                <ul className="list-disc pl-4 space-y-1.5 marker:text-zinc-500">
                                  <li>
                                    Configure automatic fallback routing when
                                    upstream nodes return{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#FF4D79]">
                                      429 RateLimitError
                                    </code>{" "}
                                    or{" "}
                                    <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#FF4D79]">
                                      503 ServiceUnavailable
                                    </code>
                                    .
                                  </li>
                                </ul>
                              </motion.div>
                            )}
                          </div>
                        )}

                        {/* TAB 2: DEPENDENCY BLAST RADIUS */}
                        {activeSwarmTab === "blast" && (
                          <motion.div
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="space-y-3 text-xs text-zinc-300 leading-relaxed"
                          >
                            <div className="font-bold text-white">
                              Upstream Caller Blast Radius (14 Modules)
                            </div>

                            <div className="rounded-xl border border-[#261829] bg-[#09050C] overflow-hidden">
                              <div className="flex items-center justify-between border-b border-[#1E1124] bg-[#130A18] px-3 py-1.5 font-mono text-[10px] text-zinc-400">
                                <span>&gt;_ CALL GRAPH INVARIANTS</span>
                                <span className="text-emerald-400">
                                  0 Circular Chains
                                </span>
                              </div>
                              <pre className="p-2.5 font-mono text-[10px] text-zinc-300 overflow-x-auto leading-relaxed">
                                {`lib/auth/session-guard.ts
 ├── app/api/gateway/route.ts   [Async Patch]
 ├── app/api/auth/route.ts      [Verified]
 ├── app/api/billing/route.ts   [Verified]
 └── lib/auth/token-vault.ts    [Edge Safe]`}
                              </pre>
                            </div>

                            {blastStreamStage >= 2 && (
                              <p className="text-zinc-300">
                                All{" "}
                                <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#FF4D79]">
                                  14 caller edges
                                </code>{" "}
                                remain type-compatible after migrating{" "}
                                <code className="rounded bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10.5px] text-[#FF4D79]">
                                  session-guard.ts
                                </code>{" "}
                                to async request storage.
                              </p>
                            )}
                          </motion.div>
                        )}

                        {/* HEAD ARCHITECT AUDIT CONCLUSION (Bottom Synthesis Block) */}
                        {conclusionWordsCount > 0 && (
                          <motion.div
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="pt-2.5 space-y-1.5 border-t border-[#25152A]/70 text-xs leading-relaxed"
                          >
                            <div className="font-bold text-white">
                              Audit Conclusion
                            </div>
                            <p className="text-zinc-300">
                              {CONCLUSION_WORDS.slice(
                                0,
                                conclusionWordsCount,
                              ).join(" ")}
                              {conclusionWordsCount <
                                CONCLUSION_WORDS.length && (
                                <span className="inline-block h-3.5 w-1 bg-[#FF2A5F] ml-1 animate-pulse align-middle" />
                              )}
                            </p>
                          </motion.div>
                        )}
                      </div>
                    )}

                    {/* 3. Copy & Speak Action Bar (Only when stream completes) */}
                    {!isStreaming && completedDuration !== undefined && (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-1 flex items-center gap-1.5 text-zinc-400"
                      >
                        <button
                          ref={copyBtnRef}
                          type="button"
                          className={cn(
                            "inline-flex items-center gap-1 h-7 px-2 rounded-md border transition-colors text-[11px]",
                            copiedSummary
                              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                              : "border-transparent text-zinc-400",
                          )}
                        >
                          {copiedSummary ? (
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
                            "inline-flex items-center gap-1 h-7 px-2 rounded-md border transition-colors text-[11px]",
                            isSpeaking
                              ? "border-crimson/40 bg-crimson/10 text-crimson"
                              : "border-transparent text-zinc-400",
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
                </div>
              )}
            </div>

            {/* FLOATING OVERLAY INPUT BAR (Exact AiChatSidebar.tsx) */}
            <div className="absolute bottom-0 inset-x-0 z-20 pt-6 pb-3 px-3 bg-gradient-to-t from-[#0E0812] via-[#0E0812]/90 to-transparent">
              {/* Dynamic Scroll-to-Bottom ArrowDown Button */}
              <AnimatePresence>
                {showScrollBottom && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.85, y: 4 }}
                    transition={{ duration: 0.15 }}
                    className="absolute -top-4 left-1/2 -translate-x-1/2 z-30 h-8 w-8 rounded-full bg-[#140D18]/95 backdrop-blur-md border border-[#28192D] shadow-lg flex items-center justify-center text-white"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </motion.div>
                )}
              </AnimatePresence>

              <div
                ref={chatInputRef}
                className={cn(
                  "relative flex items-end rounded-2xl border bg-[#140D18]/95 backdrop-blur-xl shadow-2xl transition-colors px-3 py-2 gap-2",
                  isInputFocused
                    ? "border-[#FF2A5F]/60 ring-1 ring-[#FF2A5F]/40"
                    : "border-[#28192D]",
                )}
              >
                <div className="flex-1 py-1 text-xs leading-relaxed font-sans min-h-[24px] text-left">
                  {typedQuery ? (
                    <span className="text-white">
                      {typedQuery}
                      <span className="inline-block h-3.5 w-[2px] bg-[#FF2A5F] ml-0.5 align-middle animate-pulse" />
                    </span>
                  ) : (
                    <span className="text-zinc-500">
                      Ask anything about the codebase...
                    </span>
                  )}
                </div>

                <button
                  ref={chatSendBtnRef}
                  type="button"
                  className={cn(
                    "shrink-0 h-8 w-8 rounded-xl bg-[#FF2A5F] text-white flex items-center justify-center transition-all",
                    typedQuery.trim()
                      ? "opacity-100 shadow-[0_0_12px_rgba(255,42,95,0.4)]"
                      : isStreaming
                        ? "opacity-60"
                        : "opacity-30",
                  )}
                >
                  {isStreaming ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowUp className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
