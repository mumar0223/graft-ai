"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Compass,
  Copy,
  Check,
  FileCode,
  Folder,
  FolderOpen,
  GitBranch,
  Loader2,
  Maximize2,
  MessageSquare,
  Minus,
  Network,
  Plus,
  Search,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { VirtualCursor } from "./virtual-cursor";

type MapFilter = "all" | "deprecated" | "routes" | "configs";
type ViewMode = "graph" | "files";
type ArchaeologistPhase =
  | "welcome"
  | "typing"
  | "thinking_closed"
  | "thinking_open"
  | "streaming_roadmap"
  | "complete";

interface GraphNode {
  id: string;
  label: string;
  path: string;
  category: string;
  groupLabel: string;
  coords: string;
  x: number; // base % 0-100
  y: number; // base % 0-100
  z: number; // depth factor -1 to 1
  size: number;
  color: "purple" | "blue" | "yellow" | "green";
  deprecated?: boolean;
  isRoute?: boolean;
  isConfig?: boolean;
}

const GRAPH_NODES: GraphNode[] = [
  {
    id: "session-guard",
    label: "session-guard.ts",
    path: "lib/auth/session-guard.ts",
    category: "Utility",
    groupLabel: "DATA & SECURITY (3)",
    coords: "18, -42, 4",
    x: 37,
    y: 45,
    z: 0.9,
    size: 28,
    color: "purple",
  },
  {
    id: "token-vault",
    label: "token-vault.ts",
    path: "lib/auth/token-vault.ts",
    category: "Security",
    groupLabel: "DATA & SECURITY (3)",
    coords: "-12, -18, 9",
    x: 24,
    y: 38,
    z: 0.4,
    size: 14,
    color: "purple",
  },
  {
    id: "rbac-policy",
    label: "rbac-policy.ts",
    path: "lib/auth/rbac-policy.ts",
    category: "Security",
    groupLabel: "DATA & SECURITY (3)",
    coords: "-24, 14, -6",
    x: 23,
    y: 61,
    z: -0.3,
    size: 13,
    color: "purple",
  },
  {
    id: "legacy-context",
    label: "legacy-context.ts",
    path: "lib/Compat/legacy-context.ts",
    category: "Deprecated API",
    groupLabel: "DEPRECATED SYMBOLS (4)",
    coords: "8, 34, 12",
    x: 53,
    y: 34,
    z: 0.85,
    size: 24,
    color: "yellow",
    deprecated: true,
  },
  {
    id: "sync-params",
    label: "sync-params.tsx",
    path: "app/gateway/[id]/sync-params.tsx",
    category: "Deprecated API",
    groupLabel: "DEPRECATED SYMBOLS (4)",
    coords: "32, 48, 6",
    x: 64,
    y: 24,
    z: 0.3,
    size: 14,
    color: "yellow",
    deprecated: true,
    isRoute: true,
  },
  {
    id: "buffer-parser",
    label: "buffer-parser.ts",
    path: "lib/streams/buffer-parser.ts",
    category: "Deprecated API",
    groupLabel: "DEPRECATED SYMBOLS (4)",
    coords: "45, 39, -4",
    x: 72,
    y: 28,
    z: -0.2,
    size: 16,
    color: "yellow",
    deprecated: true,
  },
  {
    id: "gateway-core",
    label: "gateway-core.ts",
    path: "lib/core/gateway-core.ts",
    category: "Core Engine",
    groupLabel: "CORE ARCHITECTURE (8)",
    coords: "0, 0, 0",
    x: 54,
    y: 49,
    z: 0.6,
    size: 20,
    color: "blue",
  },
  {
    id: "edge-proxy",
    label: "edge-proxy.ts",
    path: "lib/core/edge-proxy.ts",
    category: "Core Engine",
    groupLabel: "CORE ARCHITECTURE (8)",
    coords: "-8, 12, 5",
    x: 48,
    y: 38,
    z: 0.5,
    size: 19,
    color: "blue",
  },
  {
    id: "rate-limiter",
    label: "rate-limiter.ts",
    path: "lib/core/rate-limiter.ts",
    category: "Middleware",
    groupLabel: "CORE ARCHITECTURE (8)",
    coords: "-19, 4, -2",
    x: 31,
    y: 41,
    z: 0.2,
    size: 17,
    color: "blue",
  },
  {
    id: "webhook-dispatch",
    label: "webhook-dispatch.ts",
    path: "lib/events/webhook-dispatch.ts",
    category: "Worker",
    groupLabel: "CORE ARCHITECTURE (8)",
    coords: "-28, -9, 3",
    x: 24,
    y: 51,
    z: 0.3,
    size: 18,
    color: "blue",
  },
  {
    id: "stream-broker",
    label: "stream-broker.ts",
    path: "lib/events/stream-broker.ts",
    category: "Worker",
    groupLabel: "CORE ARCHITECTURE (8)",
    coords: "-14, -22, 8",
    x: 36,
    y: 56,
    z: 0.6,
    size: 21,
    color: "blue",
  },
  {
    id: "next-config",
    label: "next.config.mjs",
    path: "next.config.mjs",
    category: "Root Config",
    groupLabel: "ROOT CONFIGS (3)",
    coords: "-36, -30, 1",
    x: 21,
    y: 80,
    z: 0.7,
    size: 23,
    color: "blue",
    isConfig: true,
  },
  {
    id: "ts-config",
    label: "tsconfig.json",
    path: "tsconfig.json",
    category: "Root Config",
    groupLabel: "ROOT CONFIGS (3)",
    coords: "48, -10, -5",
    x: 78,
    y: 56,
    z: 0.7,
    size: 22,
    color: "blue",
    isConfig: true,
  },
  {
    id: "package-json",
    label: "package.json",
    path: "package.json",
    category: "Root Config",
    groupLabel: "ROOT CONFIGS (3)",
    coords: "42, 16, -3",
    x: 75,
    y: 36,
    z: 0.4,
    size: 19,
    color: "blue",
    isConfig: true,
    deprecated: true,
  },
  {
    id: "route-gateway",
    label: "app/api/gateway/route.ts",
    path: "app/api/gateway/route.ts",
    category: "Route Handler",
    groupLabel: "CONTROLLERS & ROUTES (5)",
    coords: "4, -18, 6",
    x: 45,
    y: 56,
    z: 0.5,
    size: 17,
    color: "green",
    isRoute: true,
  },
  {
    id: "route-telemetry",
    label: "app/api/telemetry/route.ts",
    path: "app/api/telemetry/route.ts",
    category: "Route Handler",
    groupLabel: "CONTROLLERS & ROUTES (5)",
    coords: "14, -26, 7",
    x: 55,
    y: 64,
    z: 0.75,
    size: 20,
    color: "green",
    isRoute: true,
  },
  {
    id: "route-health",
    label: "app/api/health/route.ts",
    path: "app/api/health/route.ts",
    category: "Route Handler",
    groupLabel: "CONTROLLERS & ROUTES (5)",
    coords: "12, -44, 2",
    x: 53,
    y: 87,
    z: 0.2,
    size: 14,
    color: "green",
    isRoute: true,
  },
  {
    id: "route-webhooks",
    label: "app/api/webhooks/route.ts",
    path: "app/api/webhooks/route.ts",
    category: "Route Handler",
    groupLabel: "CONTROLLERS & ROUTES (5)",
    coords: "24, -46, -2",
    x: 60,
    y: 88,
    z: -0.1,
    size: 12,
    color: "green",
    isRoute: true,
  },
];

const GRAPH_EDGES: Array<{
  from: string;
  to: string;
  color: string;
}> = [
  { from: "token-vault", to: "session-guard", color: "#8B5CF6" },
  { from: "token-vault", to: "rate-limiter", color: "#3B82F6" },
  { from: "token-vault", to: "rbac-policy", color: "#3B82F6" },
  { from: "token-vault", to: "next-config", color: "#3B82F6" },
  { from: "session-guard", to: "legacy-context", color: "#EAB308" },
  { from: "session-guard", to: "gateway-core", color: "#8B5CF6" },
  { from: "session-guard", to: "stream-broker", color: "#8B5CF6" },
  { from: "session-guard", to: "rbac-policy", color: "#8B5CF6" },
  { from: "legacy-context", to: "sync-params", color: "#EAB308" },
  { from: "legacy-context", to: "buffer-parser", color: "#EAB308" },
  { from: "legacy-context", to: "gateway-core", color: "#EAB308" },
  { from: "legacy-context", to: "route-gateway", color: "#EAB308" },
  { from: "gateway-core", to: "edge-proxy", color: "#3B82F6" },
  { from: "gateway-core", to: "package-json", color: "#3B82F6" },
  { from: "gateway-core", to: "ts-config", color: "#3B82F6" },
  { from: "gateway-core", to: "route-telemetry", color: "#10B981" },
  { from: "gateway-core", to: "route-gateway", color: "#3B82F6" },
  { from: "rbac-policy", to: "stream-broker", color: "#3B82F6" },
  { from: "rbac-policy", to: "route-telemetry", color: "#3B82F6" },
  { from: "rbac-policy", to: "ts-config", color: "#3B82F6" },
  { from: "route-gateway", to: "route-telemetry", color: "#10B981" },
  { from: "route-telemetry", to: "route-health", color: "#10B981" },
  { from: "route-telemetry", to: "route-webhooks", color: "#10B981" },
  { from: "webhook-dispatch", to: "session-guard", color: "#3B82F6" },
  { from: "rate-limiter", to: "edge-proxy", color: "#3B82F6" },
  { from: "edge-proxy", to: "package-json", color: "#3B82F6" },
];

export function CodebaseMapShowcase() {
  const [userInteracting, setUserInteracting] = React.useState(false);
  const userTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const fileTreeScrollRef = React.useRef<HTMLDivElement | null>(null);
  const chatScrollRef = React.useRef<HTMLDivElement | null>(null);

  // Canvas & Navigation States
  const [viewMode, setViewMode] = React.useState<ViewMode>("graph");
  const [activeFilter, setActiveFilter] = React.useState<MapFilter>("all");
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(
    "session-guard",
  );
  const [orbitOffset, setOrbitOffset] = React.useState<{
    x: number;
    y: number;
  }>({ x: 0, y: 0 });
  const [zoomScale, setZoomScale] = React.useState(1);

  // Code Files Explorer States
  const [expandedFolders, setExpandedFolders] = React.useState<string[]>([
    "app",
    "app/api",
    "app/gateway",
    "components",
    "components/ui",
  ]);
  const [selectedFile, setSelectedFile] = React.useState<string | null>(null);
  const [fileSearch, setFileSearch] = React.useState("");

  // Right Archaeologist Sidebar States
  const [archPhase, setArchPhase] =
    React.useState<ArchaeologistPhase>("welcome");
  const [typedQuery, setTypedQuery] = React.useState("");
  const [thinkingSec, setThinkingSec] = React.useState(1);
  const [isThoughtOpen, setIsThoughtOpen] = React.useState(false);
  const [visibleTools, setVisibleTools] = React.useState(0);
  const [toolsDone, setToolsDone] = React.useState(false);
  const [roadmapStep, setRoadmapStep] = React.useState(0);
  const [copiedRoadmap, setCopiedRoadmap] = React.useState(false);

  // Virtual Cursor State
  const [cursorPos, setCursorPos] = React.useState<{ x: number; y: number }>({
    x: 46,
    y: 44,
  });
  const [isClicking, setIsClicking] = React.useState(false);
  const [cursorLabel, setCursorLabel] = React.useState<string | undefined>(
    "Inspecting AST Node",
  );

  const fullQuery =
    "Find outdated dependencies and synthesize a modernization & hardening roadmap.";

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

  // Master Autonomous Choreography Loop (Matches Recording 2026-11-14 230858.mp4 + Screenshot 4)
  React.useEffect(() => {
    if (userInteracting) return;

    const timers: NodeJS.Timeout[] = [];
    const intervals: NodeJS.Timeout[] = [];

    if (archPhase === "welcome") {
      // Reset initial states for clean loop
      setViewMode("graph");
      setActiveFilter("all");
      setSelectedNodeId("session-guard");
      setSelectedFile(null);
      setTypedQuery("");
      setThinkingSec(1);
      setIsThoughtOpen(false);
      setVisibleTools(0);
      setToolsDone(false);
      setRoadmapStep(0);

      // 1. Cursor hovers on the open "session-guard.ts" modal card and clicks 'X' to close it (00:01 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 52.8, y: 31.5 });
          setCursorLabel("Closing Node Card");
        }, 900),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setSelectedNodeId(null);
          });
        }, 1700),
      );

      // 2. Cursor orbits the 3D graph slightly and moves to "Code Files" button on top-right of canvas (00:02 in video)
      timers.push(
        setTimeout(() => {
          setOrbitOffset({ x: 1.8, y: -1.2 });
          setCursorPos({ x: 63.5, y: 10.5 });
          setCursorLabel("Opening Code Files");
        }, 2500),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setViewMode("files");
            setCursorLabel("Browsing Repository Tree");
          });
        }, 3300),
      );

      // 3. In Code Files view, cursor scrolls down the directory tree (components/ui/...) and back up (00:03-00:06 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 24, y: 42 });
          if (fileTreeScrollRef.current) {
            fileTreeScrollRef.current.scrollTo({
              top: 240,
              behavior: "smooth",
            });
          }
        }, 4200),
      );

      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 16, y: 31 });
          if (fileTreeScrollRef.current) {
            fileTreeScrollRef.current.scrollTo({ top: 0, behavior: "smooth" });
          }
          setCursorLabel("Inspecting app/api/gateway");
        }, 5500),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setSelectedFile("app/api/gateway/route.ts");
          });
        }, 6200),
      );

      // 4. Cursor moves back to "Architecture Graph" button and clicks it (00:07-00:08 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 63.5, y: 5.5 });
          setCursorLabel("Returning to 3D Graph");
        }, 7300),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setSelectedFile(null);
            setViewMode("graph");
            setOrbitOffset({ x: -1.5, y: 1.0 });
          });
        }, 8100),
      );

      // 5. Cursor moves to Right Sidebar Archaeologist input box and clicks to type
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 83, y: 93 });
          setCursorLabel("Asking Codebase Archaeologist");
        }, 9100),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setArchPhase("typing");
          });
        }, 9900),
      );
    } else if (archPhase === "typing") {
      let idx = 0;
      setCursorLabel("Typing query...");

      const typeInt = setInterval(() => {
        idx += 4;
        if (idx >= fullQuery.length) {
          setTypedQuery(fullQuery);
          clearInterval(typeInt);

          // Move cursor to pink send button in bottom-right
          timers.push(
            setTimeout(() => {
              setCursorPos({ x: 97.2, y: 93 });
              setCursorLabel("Dispatching Query");
            }, 300),
          );

          timers.push(
            setTimeout(() => {
              triggerClick(() => {
                setTypedQuery("");
                setCursorLabel(undefined);
                setArchPhase("thinking_closed");
              });
            }, 900),
          );
        } else {
          setTypedQuery(fullQuery.slice(0, idx));
        }
      }, 28);

      intervals.push(typeInt);
    } else if (archPhase === "thinking_closed") {
      const secInt = setInterval(() => {
        setThinkingSec((s) => (s < 9 ? s + 1 : s));
      }, 400);
      intervals.push(secInt);

      // Move cursor to "Thinking... (0Xs)" accordion in right sidebar
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 76, y: 21 });
          setCursorLabel("Expanding Tool Calls");
        }, 900),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setIsThoughtOpen(true);
            setArchPhase("thinking_open");
          });
        }, 1650),
      );
    } else if (archPhase === "thinking_open") {
      // Stream the 4 tool lines with spinning blue loaders
      timers.push(setTimeout(() => setVisibleTools(1), 200));
      timers.push(setTimeout(() => setVisibleTools(2), 700));
      timers.push(setTimeout(() => setVisibleTools(3), 1200));
      timers.push(setTimeout(() => setVisibleTools(4), 1700));

      timers.push(
        setTimeout(() => {
          setCursorLabel("Streaming Hardening Roadmap...");
          setArchPhase("streaming_roadmap");
        }, 2300),
      );
    } else if (archPhase === "streaming_roadmap") {
      // Stream roadmap sections progressively and auto-scroll the right drawer
      timers.push(
        setTimeout(() => {
          setRoadmapStep(1); // Header + ASCII Roadmap Box
        }, 200),
      );

      timers.push(
        setTimeout(() => {
          setRoadmapStep(2); // 1. Dependency Pinning & 2. Async Bridge
          if (chatScrollRef.current) {
            chatScrollRef.current.scrollTo({ top: 180, behavior: "smooth" });
          }
        }, 1200),
      );

      timers.push(
        setTimeout(() => {
          setRoadmapStep(3); // 3. Payload Translation & 4. Resilience Engine
          if (chatScrollRef.current) {
            chatScrollRef.current.scrollTo({ top: 380, behavior: "smooth" });
          }
        }, 2300),
      );

      timers.push(
        setTimeout(() => {
          setRoadmapStep(4); // 7. Audit Conclusion
          setToolsDone(true); // Blue spinning loaders lock into finished blue Network icons
          setCursorLabel(undefined);
          if (chatScrollRef.current) {
            chatScrollRef.current.scrollTo({ top: 560, behavior: "smooth" });
          }
          setArchPhase("complete");
        }, 3500),
      );
    } else if (archPhase === "complete") {
      // Orbit the 3D graph & click a node while roadmap is visible, then loop back smoothly
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 37, y: 45 });
          setOrbitOffset({ x: 0, y: 0 });
          setCursorLabel("Selecting session-guard.ts");
        }, 1800),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setSelectedNodeId("session-guard");
          });
        }, 2700),
      );

      timers.push(
        setTimeout(() => {
          setArchPhase("welcome");
        }, 5200),
      );
    }

    return () => {
      timers.forEach(clearTimeout);
      intervals.forEach(clearInterval);
    };
  }, [archPhase, userInteracting]);

  const toggleFolder = (folderPath: string) => {
    setExpandedFolders((prev) =>
      prev.includes(folderPath)
        ? prev.filter((p) => p !== folderPath)
        : [...prev, folderPath],
    );
  };

  const selectedNodeObj = GRAPH_NODES.find((n) => n.id === selectedNodeId);

  const isNodeVisible = (node: GraphNode) => {
    if (activeFilter === "all") return true;
    if (activeFilter === "deprecated") return Boolean(node.deprecated);
    if (activeFilter === "routes") return Boolean(node.isRoute);
    if (activeFilter === "configs") return Boolean(node.isConfig);
    return true;
  };

  const getNodeGradient = (color: GraphNode["color"]) => {
    switch (color) {
      case "purple":
        return "radial-gradient(circle at 32% 30%, #E9D5FF 0%, #A855F7 45%, #581C87 100%)";
      case "yellow":
        return "radial-gradient(circle at 32% 30%, #FEF08A 0%, #EAB308 48%, #713F12 100%)";
      case "green":
        return "radial-gradient(circle at 32% 30%, #A7F3D0 0%, #10B981 48%, #064E3B 100%)";
      case "blue":
      default:
        return "radial-gradient(circle at 32% 30%, #BAE6FD 0%, #3B82F6 48%, #1E3A8A 100%)";
    }
  };

  const getNodeGlow = (color: GraphNode["color"]) => {
    switch (color) {
      case "purple":
        return "0 0 24px rgba(168, 85, 247, 0.7)";
      case "yellow":
        return "0 0 24px rgba(234, 179, 8, 0.7)";
      case "green":
        return "0 0 22px rgba(16, 185, 129, 0.65)";
      case "blue":
      default:
        return "0 0 22px rgba(59, 130, 246, 0.65)";
    }
  };

  const archaeologistTools = [
    {
      id: 1,
      type: "blue" as const,
      text: "Indexed 84 source files and 30 3D dependency graph nodes.",
    },
    {
      id: 2,
      type: "pink" as const,
      text: "Flagged 18 deprecated Next.js 16 & legacy SDK patterns.",
    },
    {
      id: 3,
      type: "blue" as const,
      text: "Traced upstream caller chains for lib/auth/session-guard.ts.",
    },
    {
      id: 4,
      type: "pink" as const,
      text: "Synthesized 2-phase modernization & hardening roadmap.",
    },
  ];

  return (
    <div
      onMouseMove={(e) => {
        handleUserActivity();
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = ((e.clientX - rect.left) / rect.width - 0.5) * 3;
        const relY = ((e.clientY - rect.top) / rect.height - 0.5) * 3;
        setOrbitOffset({ x: relX, y: relY });
      }}
      onClick={handleUserActivity}
      className="relative mx-auto w-full max-w-[1380px] rounded-2xl border border-[#26142A] bg-[#09050C] shadow-[0_30px_100px_rgba(0,0,0,0.95)] overflow-hidden text-left font-sans select-none"
    >
      {/* Autonomous Virtual Cursor */}
      <VirtualCursor
        x={cursorPos.x}
        y={cursorPos.y}
        isClicking={isClicking}
        visible={!userInteracting}
        label={cursorLabel}
      />

      {/* ================================================================= */}
      {/* PURE MAIN CONTENT LAYOUT: 3D CANVAS / FILES (8 Cols) + AI (4 Cols) */}
      {/* ================================================================= */}
      <div className="grid grid-cols-12 min-h-[680px] bg-[#09050C]">
        {/* ── LEFT / CENTER PANE: 3D ARCHITECTURE GRAPH OR CODE FILES (8 Cols) ── */}
        <div className="col-span-12 lg:col-span-8 relative flex flex-col justify-between border-r border-[#211226] bg-[#0A050D] overflow-hidden min-h-[680px]">
          {/* Ambient Center Magenta Nebula Glow */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FF2A5F]/[0.07] blur-[120px]" />

          {/* TOP FLOATING CONTROLS BAR */}
          <div className="relative z-20 flex items-start justify-between p-4 pointer-events-none">
            {/* Top-Left: Filter Pills (Graph Mode) OR Search Input (Files Mode) */}
            {viewMode === "graph" ? (
              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveFilter("all")}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#28162E] bg-[#130A18]/90 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>

                <div className="flex flex-wrap items-center gap-1 rounded-full border border-[#26152B] bg-[#120917]/90 p-1 backdrop-blur-md">
                  {[
                    { id: "all" as const, label: "ALL NODES" },
                    { id: "deprecated" as const, label: "DEPRECATED ONLY" },
                    {
                      id: "routes" as const,
                      label: "CONTROLLERS & ROUTES",
                    },
                    { id: "configs" as const, label: "ROOT CONFIGS" },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setActiveFilter(pill.id)}
                      className={`rounded-full px-3 py-1 font-mono text-[10px] tracking-wider uppercase transition-all cursor-pointer ${
                        activeFilter === pill.id
                          ? "bg-[#FF2A5F] text-white font-bold shadow-[0_0_16px_rgba(255,42,95,0.45)]"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="pointer-events-auto flex w-full max-w-xl items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setViewMode("graph")}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#28162E] bg-[#130A18]/90 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={fileSearch}
                    onChange={(e) => setFileSearch(e.target.value)}
                    placeholder="Search files and directories (e.g. page.tsx, auth.ts)..."
                    className="w-full rounded-full border border-[#28162E] bg-[#120A17]/95 pl-9 pr-4 py-2 text-xs text-zinc-200 placeholder-zinc-500 outline-none focus:border-[#FF2A5F]/50"
                  />
                </div>
              </div>
            )}

            {/* Top-Right Stacked View Switcher (Architecture Graph / Code Files) */}
            <div className="pointer-events-auto flex flex-col gap-1.5 rounded-2xl border border-[#2A1730] bg-[#120917]/95 p-1.5 shadow-2xl backdrop-blur-md">
              <button
                type="button"
                onClick={() => setViewMode("graph")}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === "graph"
                    ? "bg-[#FF2A5F] text-white shadow-[0_0_18px_rgba(255,42,95,0.45)]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Network className="h-3.5 w-3.5" />
                <span>Architecture Graph</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode("files")}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === "files"
                    ? "bg-[#FF2A5F] text-white shadow-[0_0_18px_rgba(255,42,95,0.45)]"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <FileCode className="h-3.5 w-3.5" />
                <span>Code Files</span>
              </button>
            </div>
          </div>

          {/* =============================================================== */}
          {/* MODE A: 3D FORCE-DIRECTED ARCHITECTURE GRAPH CANVAS             */}
          {/* =============================================================== */}
          {viewMode === "graph" ? (
            <div className="relative flex-1 min-h-[540px] w-full overflow-hidden">
              {/* 3D Zoom & Orbit Wrapper */}
              <motion.div
                animate={{
                  scale: zoomScale,
                  x: orbitOffset.x * 8,
                  y: orbitOffset.y * 8,
                }}
                transition={{ type: "spring", stiffness: 120, damping: 20 }}
                className="absolute inset-0"
              >
                {/* SVG Dependency Edges */}
                <svg className="pointer-events-none absolute inset-0 h-full w-full">
                  {GRAPH_EDGES.map((edge, idx) => {
                    const from = GRAPH_NODES.find((n) => n.id === edge.from);
                    const to = GRAPH_NODES.find((n) => n.id === edge.to);
                    if (!from || !to) return null;

                    const visible = isNodeVisible(from) && isNodeVisible(to);
                    const isSelectedEdge =
                      selectedNodeId === from.id || selectedNodeId === to.id;

                    const x1 = from.x + orbitOffset.x * from.z;
                    const y1 = from.y + orbitOffset.y * from.z;
                    const x2 = to.x + orbitOffset.x * to.z;
                    const y2 = to.y + orbitOffset.y * to.z;

                    return (
                      <line
                        key={idx}
                        x1={`${x1}%`}
                        y1={`${y1}%`}
                        x2={`${x2}%`}
                        y2={`${y2}%`}
                        stroke={edge.color}
                        strokeWidth={isSelectedEdge ? "1.6" : "1"}
                        strokeOpacity={
                          !visible ? 0.06 : isSelectedEdge ? 0.85 : 0.42
                        }
                      />
                    );
                  })}
                </svg>

                {/* 3D Specular Nodes */}
                {GRAPH_NODES.map((node) => {
                  const visible = isNodeVisible(node);
                  const isSelected = selectedNodeId === node.id;
                  const nx = node.x + orbitOffset.x * node.z;
                  const ny = node.y + orbitOffset.y * node.z;

                  return (
                    <motion.div
                      key={node.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedNodeId(node.id);
                      }}
                      animate={{
                        left: `${nx}%`,
                        top: `${ny}%`,
                        scale: isSelected ? 1.25 : 1,
                        opacity: visible ? 1 : 0.12,
                      }}
                      transition={{ duration: 0.25 }}
                      style={{
                        width: `${node.size}px`,
                        height: `${node.size}px`,
                        background: getNodeGradient(node.color),
                        boxShadow: getNodeGlow(node.color),
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full cursor-pointer"
                    >
                      {isSelected && (
                        <div className="absolute -inset-1.5 rounded-full border border-white/50 animate-ping" />
                      )}
                    </motion.div>
                  );
                })}
              </motion.div>

              {/* FLOATING NODE INSPECTION MODAL CARD (Matches 00:00 in Video) */}
              <AnimatePresence>
                {selectedNodeObj && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.92, y: 8 }}
                    transition={{ duration: 0.2 }}
                    style={{
                      left: `${Math.min(
                        Math.max(selectedNodeObj.x + 3, 22),
                        54,
                      )}%`,
                      top: `${Math.min(
                        Math.max(selectedNodeObj.y - 18, 16),
                        48,
                      )}%`,
                    }}
                    className="absolute z-30 w-72 rounded-2xl border border-[#2E1936] bg-[#130A19]/95 p-4 shadow-[0_25px_60px_rgba(0,0,0,0.9)] backdrop-blur-xl"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            selectedNodeObj.color === "purple"
                              ? "bg-purple-400"
                              : selectedNodeObj.color === "yellow"
                                ? "bg-yellow-400"
                                : selectedNodeObj.color === "green"
                                  ? "bg-emerald-400"
                                  : "bg-sky-400"
                          }`}
                        />
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          {selectedNodeObj.groupLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedNodeId(null);
                        }}
                        className="text-zinc-500 hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2">
                      <div className="text-base font-bold text-white">
                        {selectedNodeObj.label}
                      </div>
                      <div className="font-mono text-xs text-zinc-400 mt-0.5">
                        {selectedNodeObj.path}
                      </div>
                    </div>

                    <div className="my-3 border-t border-[#26152C]" />

                    <div className="grid grid-cols-2 gap-2 font-mono">
                      <div>
                        <div className="text-[10px] uppercase text-zinc-500">
                          CATEGORY
                        </div>
                        <div className="text-xs font-bold text-white mt-0.5">
                          {selectedNodeObj.category}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase text-zinc-500">
                          3D COORDINATES
                        </div>
                        <div className="text-xs font-bold text-white mt-0.5">
                          {selectedNodeObj.coords}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setArchPhase("thinking_closed")}
                      className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#FF2A5F] py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(255,42,95,0.45)] hover:bg-[#FF2A5F]/90 transition-all cursor-pointer"
                    >
                      <span>Send to Migration Studio</span>
                      <span>→</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* BOTTOM CANVAS OVERLAY CONTROLS (Legend + Orbit Hints + Zoom) */}
              <div className="pointer-events-none absolute bottom-3 left-4 right-4 z-20 flex items-center justify-between">
                {/* Bottom-Left Legend Pill */}
                <div className="pointer-events-auto flex items-center gap-6 rounded-full border border-[#26152B] bg-[#120A17]/90 px-3.5 py-1.5 text-xs text-zinc-300 backdrop-blur-md cursor-pointer">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#FF2A5F]" />
                    <span className="font-medium">Legend</span>
                  </div>
                  <ChevronDown className="h-3 w-3 text-zinc-500" />
                </div>

                {/* Bottom-Center 3D Interaction Hint */}
                <div className="hidden md:block font-mono text-[11px] text-zinc-500">
                  Left Click: Orbit &nbsp;•&nbsp; Right Click: Pan &nbsp;•&nbsp;
                  Scroll: Zoom
                </div>

                {/* Bottom-Right Zoom Pill */}
                <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-[#26152B] bg-[#120A17]/90 px-3 py-1.5 text-zinc-400 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() =>
                      setZoomScale((z) => Math.min(z + 0.15, 1.45))
                    }
                    className="hover:text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoomScale((z) => Math.max(z - 0.15, 0.8))}
                    className="hover:text-white cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoomScale(1);
                      setOrbitOffset({ x: 0, y: 0 });
                    }}
                    className="hover:text-white cursor-pointer"
                  >
                    <Maximize2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* =============================================================== */
            /* MODE B: CODE FILES DIRECTORY TREE EXPLORER (Matches Image 10)   */
            /* =============================================================== */
            <div
              ref={fileTreeScrollRef}
              className="relative z-10 flex-1 overflow-y-auto px-6 py-2 max-h-[540px] scroll-smooth"
            >
              <div className="grid grid-cols-12 gap-4">
                <div
                  className={`${
                    selectedFile ? "col-span-12 md:col-span-6" : "col-span-12"
                  } space-y-1 font-mono text-xs`}
                >
                  {/* Folder: app */}
                  <div>
                    <div
                      onClick={() => toggleFolder("app")}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-zinc-200 hover:bg-[#160C1C] cursor-pointer"
                    >
                      {expandedFolders.includes("app") ? (
                        <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
                      )}
                      <FolderOpen className="h-4 w-4 text-amber-400" />
                      <span className="font-semibold">app</span>
                    </div>

                    {expandedFolders.includes("app") && (
                      <div className="pl-5 space-y-1">
                        {/* Subfolder: app/api */}
                        <div
                          onClick={() => toggleFolder("app/api")}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-zinc-200 hover:bg-[#160C1C] cursor-pointer"
                        >
                          {expandedFolders.includes("app/api") ? (
                            <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
                          )}
                          <FolderOpen className="h-4 w-4 text-amber-400" />
                          <span>api</span>
                        </div>

                        {expandedFolders.includes("app/api") && (
                          <div className="pl-5 space-y-1">
                            {[
                              {
                                name: "gateway",
                                file: "app/api/gateway/route.ts",
                              },
                              { name: "auth", file: "app/api/auth/route.ts" },
                              {
                                name: "billing",
                                file: "app/api/billing/route.ts",
                              },
                              {
                                name: "connections",
                                file: "app/api/connections/route.ts",
                              },
                              {
                                name: "inngest",
                                file: "app/api/inngest/route.ts",
                              },
                              { name: "oauth", file: "app/api/oauth/route.ts" },
                              {
                                name: "telemetry",
                                file: "app/api/telemetry/route.ts",
                              },
                            ].map((sub) => (
                              <div
                                key={sub.name}
                                onClick={() => setSelectedFile(sub.file)}
                                className={`flex items-center gap-2 rounded-lg px-2 py-1.5 cursor-pointer ${
                                  selectedFile === sub.file
                                    ? "bg-[#FF2A5F]/15 text-white border border-[#FF2A5F]/40"
                                    : "text-zinc-300 hover:bg-[#160C1C]"
                                }`}
                              >
                                <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
                                <Folder className="h-4 w-4 text-amber-400" />
                                <span>{sub.name}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Subfolder: app/connect */}
                        <div
                          onClick={() => toggleFolder("app/gateway")}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-zinc-200 hover:bg-[#160C1C] cursor-pointer"
                        >
                          <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                          <FolderOpen className="h-4 w-4 text-amber-400" />
                          <span>connect</span>
                        </div>

                        <div className="pl-5">
                          <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-zinc-300 hover:bg-[#160C1C] cursor-pointer">
                            <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
                            <Folder className="h-4 w-4 text-amber-400" />
                            <span>success</span>
                          </div>
                        </div>

                        {/* Root app files */}
                        {["layout.tsx", "not-found.tsx", "page.tsx"].map(
                          (f) => (
                            <div
                              key={f}
                              onClick={() => setSelectedFile(`app/${f}`)}
                              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 pl-6 text-zinc-300 hover:bg-[#160C1C] cursor-pointer"
                            >
                              <FileCode className="h-4 w-4 text-zinc-500" />
                              <span>{f}</span>
                            </div>
                          ),
                        )}
                      </div>
                    )}
                  </div>

                  {/* Folder: components */}
                  <div className="pt-1">
                    <div
                      onClick={() => toggleFolder("components")}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-zinc-200 hover:bg-[#160C1C] cursor-pointer"
                    >
                      <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                      <FolderOpen className="h-4 w-4 text-amber-400" />
                      <span className="font-semibold">components</span>
                    </div>

                    {expandedFolders.includes("components") && (
                      <div className="pl-5 space-y-1">
                        <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 pl-6 text-zinc-300 hover:bg-[#160C1C] cursor-pointer">
                          <FileCode className="h-4 w-4 text-zinc-500" />
                          <span>animated-background.tsx</span>
                        </div>
                        <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 pl-6 text-zinc-300 hover:bg-[#160C1C] cursor-pointer">
                          <FileCode className="h-4 w-4 text-zinc-500" />
                          <span>theme-provider.tsx</span>
                        </div>

                        {/* Subfolder: components/ui */}
                        <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-zinc-200 hover:bg-[#160C1C] cursor-pointer">
                          <ChevronDown className="h-3.5 w-3.5 text-zinc-500" />
                          <FolderOpen className="h-4 w-4 text-amber-400" />
                          <span>ui</span>
                        </div>

                        <div className="pl-6 space-y-1">
                          {[
                            "accordion.tsx",
                            "alert-dialog.tsx",
                            "alert.tsx",
                            "aspect-ratio.tsx",
                            "attachment.tsx",
                            "avatar.tsx",
                            "badge.tsx",
                            "breadcrumb.tsx",
                            "button.tsx",
                            "calendar.tsx",
                            "card.tsx",
                          ].map((uiFile) => (
                            <div
                              key={uiFile}
                              onClick={() =>
                                setSelectedFile(`components/ui/${uiFile}`)
                              }
                              className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-zinc-300 hover:bg-[#160C1C] cursor-pointer"
                            >
                              <FileCode className="h-4 w-4 text-zinc-500" />
                              <span>{uiFile}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Optional Inline File AST Inspector Preview when a file is clicked */}
                <AnimatePresence>
                  {selectedFile && (
                    <motion.div
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 12 }}
                      className="col-span-12 md:col-span-6 rounded-2xl border border-[#2B1832] bg-[#120A17] p-4 font-mono text-xs space-y-3 self-start sticky top-2"
                    >
                      <div className="flex items-center justify-between border-b border-[#241429] pb-2">
                        <span className="font-bold text-white">
                          {selectedFile}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedFile(null)}
                          className="text-zinc-500 hover:text-white cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="rounded-lg bg-[#0A050D] p-3 text-[11px] space-y-1 text-zinc-300 leading-relaxed">
                        <div className="text-zinc-500">
                          // AST Static Symbol Inspection
                        </div>
                        <div>
                          <span className="text-[#FF2A5F]">export async</span>{" "}
                          function <span className="text-sky-400">POST</span>(
                          req: NextRequest, context: RouteContext) {"{"}
                        </div>
                        <div className="bg-amber-500/15 text-amber-300 px-1.5 py-0.5 rounded">
                          &nbsp;&nbsp;// [AST Flag] Sync params access detected
                        </div>
                        <div>
                          &nbsp;&nbsp;const {"{"} routeId {"}"} ={" "}
                          <span className="text-emerald-400">await</span>{" "}
                          context.params;
                        </div>
                        <div>
                          &nbsp;&nbsp;return NextResponse.json({"{"} status:
                          &quot;ok&quot;, routeId {"}"});
                        </div>
                        <div>{"}"}</div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* BOTTOM REPOSITORY STATUS BAR (Matches Images 4 & 10) */}
          <div className="relative z-20 flex h-11 items-center justify-between border-t border-[#211226] bg-[#0D0711]/95 px-4 text-xs">
            <div className="flex items-center gap-2.5 font-mono">
              <FileCode className="h-3.5 w-3.5 text-[#FF2A5F]" />
              <span className="font-bold text-white">
                acme-cloud/hyper-gateway
              </span>
              <span className="flex items-center gap-1 text-zinc-400">
                <GitBranch className="h-3 w-3" />
                <span>main</span>
              </span>
              <span className="text-zinc-600">•</span>
              <span className="text-zinc-400">TypeScript</span>
            </div>

            <div className="flex items-center gap-3 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-semibold text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>76% Health</span>
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Nightly AST Armed</span>
              </span>
            </div>
          </div>
        </div>

        {/* ── RIGHT SIDEBAR: CODEBASE ARCHAEOLOGIST AI (4 Cols) ── */}
        <div className="col-span-12 lg:col-span-4 relative flex flex-col justify-between bg-[#0E0712] min-h-[680px]">
          {/* Center Divider Collapse Pill Tab (Matches Images 4 & 10) */}
          <div className="hidden lg:flex absolute -left-3 top-1/2 -translate-y-1/2 z-30 h-9 w-3.5 items-center justify-center rounded-full border border-[#2C1833] bg-[#140A19] text-zinc-400">
            <ChevronLeft className="h-3 w-3" />
          </div>

          {/* Archaeologist Top Header */}
          <div className="flex h-12 items-center justify-between border-b border-[#211226] px-4">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#FF2A5F] shadow-[0_0_8px_#FF2A5F]" />
              <span className="text-xs font-bold text-white truncate">
                hyper-gateway — Archaeologist
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-zinc-400">
              <MessageSquare className="h-3.5 w-3.5 hover:text-white cursor-pointer" />
              <Plus
                onClick={() => setArchPhase("welcome")}
                className="h-4 w-4 hover:text-white cursor-pointer"
              />
            </div>
          </div>

          {/* Archaeologist Body: Welcome View vs Streaming Roadmap View */}
          {archPhase === "welcome" || archPhase === "typing" ? (
            <div className="flex flex-1 flex-col items-center justify-center px-5 py-8 text-center">
              {/* Glowing Pink Compass Circle */}
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[#FF2A5F]/35 bg-[#FF2A5F]/10 shadow-[0_0_40px_rgba(255,42,95,0.25)]">
                <Compass className="h-6 w-6 text-[#FF2A5F]" />
              </div>

              <h3 className="text-base font-bold text-white">
                What codebase questions do you have?
              </h3>
              <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed max-w-xs">
                Live source inspection, AST deprecation scans, dependency blast
                radius, and migration PR synthesis.
              </p>

              {/* 3 Starter Prompt Pills */}
              <div className="mt-6 w-full space-y-2.5 text-left">
                {[
                  {
                    icon: FileCode,
                    label: "Which files use deprecated APIs?",
                  },
                  {
                    icon: Network,
                    label: "Trace the auth dependency chain",
                  },
                  {
                    icon: Sparkles,
                    label: "Synthesize Next.js 16 migration PR",
                  },
                ].map((item, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setArchPhase("thinking_closed")}
                    className="flex w-full items-center gap-2.5 rounded-xl border border-[#25142B] bg-[#140B1A] px-3.5 py-2.5 text-xs text-zinc-300 hover:border-[#FF2A5F]/40 hover:text-white transition-all cursor-pointer"
                  >
                    <item.icon className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* ============================================================= */
            /* ACTIVE STREAMING ROADMAP VIEW (Matches Screenshot 4)          */
            /* ============================================================= */
            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto p-4 space-y-4 max-h-[555px] scroll-smooth"
            >
              {/* User Query Bubble */}
              <div className="flex justify-end">
                <div className="max-w-[90%] rounded-2xl border border-[#FF2A5F]/40 bg-[#190D20] px-3.5 py-2.5 text-xs text-white shadow-[0_0_20px_rgba(255,42,95,0.12)]">
                  {fullQuery}
                </div>
              </div>

              {/* Thinking Accordion with Spinning Blue Tool Loaders -> Network Icons */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setIsThoughtOpen((o) => !o)}
                  className="inline-flex items-center gap-1.5 font-mono text-xs cursor-pointer"
                >
                  <span
                    className={
                      !toolsDone
                        ? "text-[#FF2A5F] font-semibold animate-pulse"
                        : "text-zinc-400"
                    }
                  >
                    {!toolsDone
                      ? `Thinking... (0${thinkingSec}s)`
                      : "Thought for 14s"}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-zinc-500 transition-transform ${
                      isThoughtOpen ? "rotate-0" : "-rotate-90"
                    }`}
                  />
                </button>

                <AnimatePresence>
                  {isThoughtOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-2 pl-1 overflow-hidden"
                    >
                      {archaeologistTools.slice(0, visibleTools).map((tool) => (
                        <div
                          key={tool.id}
                          className="flex items-center gap-2.5 text-[11px] text-zinc-300"
                        >
                          {tool.type === "blue" ? (
                            !toolsDone ? (
                              <Loader2 className="h-3.5 w-3.5 shrink-0 text-sky-400 animate-spin" />
                            ) : (
                              <Network className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                            )
                          ) : (
                            <FileCode className="h-3.5 w-3.5 shrink-0 text-[#FF2A5F]" />
                          )}
                          <span>{tool.text}</span>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Streamed Report: G. Modernization & Hardening Roadmap (Matches Image 4) */}
              {roadmapStep >= 1 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-3 pt-1 text-xs text-zinc-300 leading-relaxed"
                >
                  <h4 className="text-xs font-bold text-white border-b border-[#241429] pb-1.5">
                    6. Modernization & Hardening Roadmap
                  </h4>

                  {/* ASCII Modernization Roadmap Code Box */}
                  <div className="rounded-xl border border-[#26152B] bg-[#0B060E] overflow-hidden">
                    <div className="flex items-center justify-between border-b border-[#1E1023] bg-[#130A18] px-3 py-1 font-mono text-[10px] text-zinc-400">
                      <span>&gt;_ code</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCopiedRoadmap(true);
                          setTimeout(() => setCopiedRoadmap(false), 1400);
                        }}
                        className="flex items-center gap-1 hover:text-white cursor-pointer"
                      >
                        {copiedRoadmap ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>Copy</span>
                      </button>
                    </div>
                    <pre className="p-3 font-mono text-[10px] text-zinc-300 overflow-x-auto leading-relaxed">
                      {`                 MODERNIZATION ROADMAP
                 ─────────────────────
PHASE 1: SDK & CORE STABILITY     PHASE 2: AGENT ARCHITECTURE
─────────────────────────────     ───────────────────────────
[x] Upgrade Next.js -> 16.0.1     [ ] Transition to LangGraph
[x] Upgrade @ai-sdk -> 4.0.114    [ ] Add deterministic AST loop
[x] Migrate Pydantic v1 -> v2     [ ] Replace sync params access
[x] Enforce schema invariants     [ ] Inject E2B sandbox checks`}
                    </pre>
                  </div>
                </motion.div>
              )}

              {roadmapStep >= 2 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-2.5 text-[11px] text-zinc-300 leading-relaxed"
                >
                  <div className="font-bold text-white">
                    1. Dependency Pinning & Upgrades:
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-zinc-400">
                    <li>
                      Enforce{" "}
                      <code className="rounded bg-[#FF2A5F]/15 px-1 py-0.5 font-mono text-[10px] text-[#FF2A5F]">
                        next&gt;=16.0.1, @ai-sdk/openai&gt;=4.0.111,
                        zod&gt;=3.24.0
                      </code>
                      .
                    </li>
                    <li>
                      Purge deprecated{" "}
                      <code className="rounded bg-[#FF2A5F]/15 px-1 py-0.5 font-mono text-[10px] text-[#FF2A5F]">
                        legacy-context.ts sync request headers
                      </code>{" "}
                      and migrate fully to{" "}
                      <code className="rounded bg-[#1B1021] px-1 py-0.5 font-mono text-[10px] text-emerald-400">
                        await cookies() / await headers()
                      </code>
                      .
                    </li>
                  </ul>

                  <div className="font-bold text-white pt-1">
                    2. Asynchronous Gateway Bridge Integration:
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-zinc-400">
                    <li>
                      Isolate HTTP webhook dispatches in{" "}
                      <code className="text-[#FF2A5F]">
                        webhook-dispatch.ts
                      </code>{" "}
                      using non-blocking Inngest background workers.
                    </li>
                    <li>
                      Pipe streamed LLM tokens directly via throttled{" "}
                      <code className="text-[#FF2A5F]">stream-broker.ts</code>{" "}
                      channels rate-limited to 1 update per 750ms.
                    </li>
                  </ul>
                </motion.div>
              )}

              {roadmapStep >= 3 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-2.5 text-[11px] text-zinc-300 leading-relaxed"
                >
                  <div className="font-bold text-white">
                    3. Edge Payload Translation Layer:
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-zinc-400">
                    <li>
                      Implement regex-free AST transforms in{" "}
                      <code className="text-[#FF2A5F]">buffer-parser.ts</code>{" "}
                      to replace legacy{" "}
                      <code className="text-[#FF2A5F]">new Buffer()</code>{" "}
                      allocations with zero-copy{" "}
                      <code className="text-emerald-400">Buffer.from()</code>.
                    </li>
                  </ul>

                  <div className="font-bold text-white pt-1">
                    4. Resilience & Fallback Engine:
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-zinc-400">
                    <li>
                      Configure automatic circuit-breaker fallback in{" "}
                      <code className="text-[#FF2A5F]">session-guard.ts</code>{" "}
                      if primary OAuth provider latency exceeds{" "}
                      <code className="text-[#FF2A5F]">1,200ms</code>.
                    </li>
                  </ul>
                </motion.div>
              )}

              {roadmapStep >= 4 && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-1.5 border-t border-[#241429] pt-2.5 text-[11px] leading-relaxed"
                >
                  <div className="font-bold text-white">
                    7. Audit Conclusion
                  </div>
                  <p className="text-zinc-400">
                    The routing tier of{" "}
                    <code className="text-[#FF2A5F]">
                      acme-cloud/hyper-gateway
                    </code>{" "}
                    contained synchronous Next.js 14 route parameters and
                    deprecated Node buffer primitives. Applying the synthesized
                    AST codemods raises repository health from{" "}
                    <span className="text-white font-semibold">76% to 98%</span>{" "}
                    with zero breaking caller regressions.
                  </p>
                </motion.div>
              )}
            </div>
          )}

          {/* Bottom Archaeologist Input Box */}
          <div className="border-t border-[#211226] bg-[#0B060E] p-3">
            <div className="flex items-center justify-between rounded-full border border-[#28162E] bg-[#130A18] pl-4 pr-1.5 py-1.5">
              <input
                type="text"
                readOnly
                value={typedQuery}
                placeholder="Ask anything about the codebase..."
                className="w-full bg-transparent text-xs text-white placeholder-zinc-500 outline-none"
              />
              <button
                type="button"
                onClick={() => setArchPhase("thinking_closed")}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all cursor-pointer ${
                  typedQuery.length > 0
                    ? "bg-[#FF2A5F] text-white shadow-[0_0_14px_rgba(255,42,95,0.5)]"
                    : "bg-[#FF2A5F]/40 text-white/70 hover:bg-[#FF2A5F]"
                }`}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
