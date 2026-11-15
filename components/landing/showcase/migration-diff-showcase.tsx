"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  FileCode,
  Copy,
  Check,
  Columns2,
  Rows2,
  ExternalLink,
  CheckCircle2,
  ShieldCheck,
  Loader2,
  GitPullRequest,
} from "lucide-react";
import { VirtualCursor } from "./virtual-cursor";

interface DiffLinePair {
  lineNum: number;
  type: "context" | "modified";
  keyName?: string;
  oldVal?: string;
  newVal?: string;
  rawText?: string;
  valueType?: "string" | "boolean" | "code";
  comma?: boolean;
}

const PACKAGE_JSON_LINES: DiffLinePair[] = [
  { lineNum: 1, type: "context", rawText: "{" },
  {
    lineNum: 2,
    type: "context",
    keyName: "name",
    oldVal: "hyper-gateway",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 3,
    type: "context",
    keyName: "version",
    oldVal: "0.1.0",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 4,
    type: "context",
    keyName: "private",
    oldVal: "true",
    valueType: "boolean",
    comma: true,
  },
  { lineNum: 5, type: "context", keyName: "scripts", rawText: ": {" },
  {
    lineNum: 6,
    type: "context",
    keyName: "dev",
    oldVal: "next dev",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 7,
    type: "context",
    keyName: "build",
    oldVal: "next build",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 8,
    type: "context",
    keyName: "start",
    oldVal: "next start",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 9,
    type: "context",
    keyName: "lint",
    oldVal: "next lint",
    valueType: "string",
    comma: false,
  },
  { lineNum: 10, type: "context", rawText: "  }," },
  { lineNum: 11, type: "context", keyName: "dependencies", rawText: ": {" },
  {
    lineNum: 12,
    type: "modified",
    keyName: "@ai-sdk/amazon-bedrock",
    oldVal: "3.0.11",
    newVal: "^3.0.135",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 13,
    type: "modified",
    keyName: "@ai-sdk/google",
    oldVal: "3.0.8",
    newVal: "^3.0.114",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 14,
    type: "modified",
    keyName: "@ai-sdk/openai",
    oldVal: "3.0.7",
    newVal: "^3.0.111",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 15,
    type: "modified",
    keyName: "@ai-sdk/react",
    oldVal: "3.0.16",
    newVal: "^3.0.170",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 16,
    type: "modified",
    keyName: "@base-ui/react",
    oldVal: "1.4.0",
    newVal: "^1.9.0",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 17,
    type: "modified",
    keyName: "@opentelemetry/api",
    oldVal: "1.7.0",
    newVal: "^1.9.0",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 18,
    type: "modified",
    keyName: "@upstash/ratelimit",
    oldVal: "2.0.1",
    newVal: "^2.0.5",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 19,
    type: "modified",
    keyName: "@upstash/redis",
    oldVal: "1.31.0",
    newVal: "^1.34.3",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 20,
    type: "modified",
    keyName: "inngest",
    oldVal: "3.22.0",
    newVal: "^3.29.4",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 21,
    type: "modified",
    keyName: "lucide-react",
    oldVal: "0.446.0",
    newVal: "^0.475.0",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 22,
    type: "modified",
    keyName: "next-auth",
    oldVal: "4.24.7",
    newVal: "^4.24.15",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 23,
    type: "modified",
    keyName: "framer-motion",
    oldVal: "11.5.0",
    newVal: "^11.15.0",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 24,
    type: "modified",
    keyName: "tailwind-merge",
    oldVal: "2.4.0",
    newVal: "^2.6.0",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 25,
    type: "modified",
    keyName: "typescript",
    oldVal: "5.5.4",
    newVal: "^5.7.3",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 26,
    type: "modified",
    keyName: "zod",
    oldVal: "3.23.2",
    newVal: "^3.24.1",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 27,
    type: "context",
    keyName: "next",
    oldVal: "16.4.1",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 28,
    type: "context",
    keyName: "react",
    oldVal: "19.0.0",
    valueType: "string",
    comma: true,
  },
  {
    lineNum: 29,
    type: "context",
    keyName: "react-dom",
    oldVal: "19.0.0",
    valueType: "string",
    comma: false,
  },
  { lineNum: 30, type: "context", rawText: "  }" },
  { lineNum: 31, type: "context", rawText: "}" },
];

const ROUTE_TS_LINES: DiffLinePair[] = [
  {
    lineNum: 1,
    type: "context",
    rawText: 'import { NextRequest, NextResponse } from "next/server";',
  },
  {
    lineNum: 2,
    type: "context",
    rawText: 'import { headers, cookies } from "next/headers";',
  },
  {
    lineNum: 3,
    type: "context",
    rawText: 'import { verifyGatewaySession } from "@/lib/auth/session-guard";',
  },
  { lineNum: 4, type: "context", rawText: "" },
  {
    lineNum: 5,
    type: "modified",
    oldVal:
      "export async function POST(req: NextRequest, { params }: { params: { id: string } }) {",
    newVal:
      "export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {",
    valueType: "code",
  },
  {
    lineNum: 6,
    type: "modified",
    oldVal: "  const routeId = params.id;",
    newVal: "  const { id: routeId } = await context.params;",
    valueType: "code",
  },
  {
    lineNum: 7,
    type: "modified",
    oldVal: '  const authHeader = headers().get("x-gateway-token");',
    newVal: '  const authHeader = (await headers()).get("x-gateway-token");',
    valueType: "code",
  },
  {
    lineNum: 8,
    type: "modified",
    oldVal: '  const sessionCookie = cookies().get("graft_session")?.value;',
    newVal:
      '  const sessionCookie = (await cookies()).get("graft_session")?.value;',
    valueType: "code",
  },
  {
    lineNum: 9,
    type: "modified",
    oldVal: "  const payloadBuffer = new Buffer(await req.text());",
    newVal: '  const payloadBuffer = Buffer.from(await req.text(), "utf-8");',
    valueType: "code",
  },
  {
    lineNum: 10,
    type: "modified",
    oldVal:
      "  const session = verifyGatewaySession(authHeader, sessionCookie);",
    newVal:
      "  const session = await verifyGatewaySession(authHeader, sessionCookie);",
    valueType: "code",
  },
  {
    lineNum: 11,
    type: "context",
    rawText:
      "  return NextResponse.json({ ok: true, routeId, bytes: payloadBuffer.byteLength, session });",
  },
  { lineNum: 12, type: "context", rawText: "}" },
];

export function MigrationDiffShowcase() {
  const [userInteracting, setUserInteracting] = React.useState(false);
  const userTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  // Diff Viewer States
  const [selectedFile, setSelectedFile] = React.useState<
    "package.json" | "app/api/gateway/route.ts"
  >("package.json");
  const [viewMode, setViewMode] = React.useState<"split" | "unified">("split");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [copiedDiff, setCopiedDiff] = React.useState(false);
  const [pushState, setPushState] = React.useState<
    "idle" | "verifying" | "pushed"
  >("idle");

  // Virtual Cursor State
  const [cursorPos, setCursorPos] = React.useState<{ x: number; y: number }>({
    x: 48,
    y: 44,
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

  // Autonomous Choreography Loop
  React.useEffect(() => {
    if (userInteracting) return;

    const timers: NodeJS.Timeout[] = [];

    // Reset initial state at loop start
    setSelectedFile("package.json");
    setViewMode("split");
    setSearchQuery("");
    setPushState("idle");

    // 1. Inspect the Split Diff lines on package.json
    timers.push(
      setTimeout(() => {
        setCursorPos({ x: 56, y: 42 });
        setCursorLabel("15 Deterministic Semver Upgrades");
      }, 900),
    );

    // 2. Move cursor to "Unified" toggle button & click
    timers.push(
      setTimeout(() => {
        setCursorPos({ x: 83.2, y: 4.2 });
        setCursorLabel("Switching to Unified Diff");
      }, 2400),
    );

    timers.push(
      setTimeout(() => {
        triggerClick(() => {
          setViewMode("unified");
        });
      }, 3200),
    );

    // 3. Move cursor back to "Split" toggle button & click
    timers.push(
      setTimeout(() => {
        setCursorPos({ x: 79.2, y: 4.2 });
        setCursorLabel("Restoring Side-by-Side Split View");
      }, 4700),
    );

    timers.push(
      setTimeout(() => {
        triggerClick(() => {
          setViewMode("split");
        });
      }, 5400),
    );

    // 4. Move cursor to Right Sidebar "Changed Files" -> click second file (app/api/gateway/route.ts)
    timers.push(
      setTimeout(() => {
        setCursorPos({ x: 91, y: 27 });
        setCursorLabel("Inspecting AST Route Codemod");
      }, 6600),
    );

    timers.push(
      setTimeout(() => {
        triggerClick(() => {
          setSelectedFile("app/api/gateway/route.ts");
        });
      }, 7400),
    );

    // 5. Return to package.json in Changed Files
    timers.push(
      setTimeout(() => {
        setCursorPos({ x: 91, y: 20.5 });
        setCursorLabel("Viewing package.json Diff");
      }, 9200),
    );

    timers.push(
      setTimeout(() => {
        triggerClick(() => {
          setSelectedFile("package.json");
        });
      }, 9900),
    );

    // 6. Move cursor to "Approve & Push to GitHub" button & click
    timers.push(
      setTimeout(() => {
        setCursorPos({ x: 93, y: 4.2 });
        setCursorLabel("Pushing Verified PR to GitHub");
      }, 11000),
    );

    timers.push(
      setTimeout(() => {
        triggerClick(() => {
          setPushState("verifying");
          setCursorLabel("Running E2B Sandbox Check...");
        });
      }, 11800),
    );

    timers.push(
      setTimeout(() => {
        setPushState("pushed");
        setCursorLabel(undefined);
      }, 13200),
    );

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [userInteracting]);

  const activeLines =
    selectedFile === "package.json" ? PACKAGE_JSON_LINES : ROUTE_TS_LINES;
  const activeStats =
    selectedFile === "package.json"
      ? { added: 15, removed: 15 }
      : { added: 6, removed: 6 };

  const renderFormattedLineContent = (
    line: DiffLinePair,
    side: "old" | "new",
  ) => {
    if (line.rawText !== undefined && !line.keyName) {
      return <span className="text-zinc-300">{line.rawText}</span>;
    }

    if (line.valueType === "code") {
      const codeText = side === "old" ? line.oldVal : line.newVal;
      return (
        <span
          className={
            side === "old" ? "text-red-200" : "text-emerald-300 font-medium"
          }
        >
          {codeText}
        </span>
      );
    }

    if (line.keyName && line.rawText) {
      return (
        <span>
          <span className="text-sky-400">
            &nbsp;&nbsp;&quot;{line.keyName}&quot;
          </span>
          <span className="text-zinc-300">{line.rawText}</span>
        </span>
      );
    }

    const val =
      line.type === "modified"
        ? side === "old"
          ? line.oldVal
          : line.newVal
        : line.oldVal;

    const indent =
      line.lineNum >= 6 && line.lineNum <= 9
        ? "    "
        : line.lineNum >= 12 && line.lineNum <= 29
          ? "    "
          : "  ";

    return (
      <span>
        <span className="whitespace-pre text-sky-400">
          {indent}&quot;{line.keyName}&quot;
        </span>
        <span className="text-zinc-300">: </span>
        {line.valueType === "boolean" ? (
          <span className="text-indigo-400 font-semibold">{val}</span>
        ) : (
          <span className="text-emerald-400">&quot;{val}&quot;</span>
        )}
        {line.comma && <span className="text-zinc-400">,</span>}
      </span>
    );
  };

  return (
    <div
      onMouseMove={handleUserActivity}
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
      {/* TOP SUB-HEADER: BREADCRUMB + CODE SEARCH + SPLIT/UNIFIED + PUSH   */}
      {/* ================================================================= */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F1124] bg-[#0D0711] px-4 py-2.5">
        {/* Left: Back Circle + Breadcrumb Path */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-[#28162E] bg-[#140A19] text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <div className="font-mono text-xs flex items-center gap-1.5">
            <span className="text-zinc-500">/</span>
            <span className="text-zinc-400">acme-cloud/hyper-gateway</span>
            <span className="text-zinc-500">/</span>
            <span className="font-bold text-white">{selectedFile}</span>
          </div>
        </div>

        {/* Center: Search within code... ⌘F */}
        <div className="hidden md:flex w-72 items-center justify-between rounded-full border border-[#26152B] bg-[#120A17] px-3.5 py-1 text-xs text-zinc-400 focus-within:border-[#FF2A5F]/50">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search within code..."
            className="w-full bg-transparent text-xs text-white placeholder-zinc-500 outline-none"
          />
          <kbd className="ml-2 font-mono text-[10px] text-zinc-500">⌘F</kbd>
        </div>

        {/* Right: Split / Unified Toggle + Approve & Push to GitHub */}
        <div className="flex items-center gap-2.5">
          {/* Split | Unified Pill */}
          <div className="flex items-center rounded-full border border-[#28162E] bg-[#120A17] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-all cursor-pointer ${
                viewMode === "split"
                  ? "bg-[#FF2A5F] text-white font-semibold shadow-[0_0_15px_rgba(255,42,95,0.4)]"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Columns2 className="h-3 w-3" />
              <span>Split</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("unified")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-all cursor-pointer ${
                viewMode === "unified"
                  ? "bg-[#FF2A5F] text-white font-semibold shadow-[0_0_15px_rgba(255,42,95,0.4)]"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Rows2 className="h-3 w-3" />
              <span>Unified</span>
            </button>
          </div>

          {/* Approve & Push to GitHub CTA */}
          <button
            type="button"
            onClick={() => {
              setPushState("verifying");
              setTimeout(() => setPushState("pushed"), 1200);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              pushState === "pushed"
                ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                : "bg-[#FF2A5F] text-white shadow-[0_0_20px_rgba(255,42,95,0.45)] hover:bg-[#FF2A5F]/90"
            }`}
          >
            {pushState === "verifying" ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Verifying in E2B Sandbox...</span>
              </>
            ) : pushState === "pushed" ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>PR #142 Pushed to GitHub ✓</span>
              </>
            ) : (
              <>
                <span>Approve & Push to GitHub</span>
                <ExternalLink className="h-3 w-3" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MAIN 2-COLUMN WORKSPACE: DIFF VIEWER (9 Cols) + CHANGED FILES (3) */}
      {/* ================================================================= */}
      <div className="grid grid-cols-12 min-h-[650px] bg-[#09050C]">
        {/* ── LEFT / CENTER COLUMN: CODE DIFF VIEWER (9 Cols) ── */}
        <div className="col-span-12 lg:col-span-9 flex flex-col border-r border-[#1F1124] bg-[#09050C]">
          {/* File Tab Sub-Header Bar */}
          <div className="flex items-center justify-between border-b border-[#1F1124] bg-[#0D0711] px-4 py-2">
            <div className="flex items-center gap-2 font-mono text-xs">
              <FileCode className="h-3.5 w-3.5 text-[#FF2A5F]" />
              <span className="font-bold text-white">{selectedFile}</span>
              <Copy className="h-3 w-3 text-zinc-500 hover:text-zinc-300 cursor-pointer" />
            </div>

            <div className="flex items-center gap-3 font-mono text-xs">
              <div className="flex items-center gap-1.5 font-bold">
                <span className="text-emerald-400">+{activeStats.added}</span>
                <span className="text-red-400">-{activeStats.removed}</span>
              </div>
              <span className="text-zinc-700">|</span>
              <button
                type="button"
                onClick={() => {
                  setCopiedDiff(true);
                  setTimeout(() => setCopiedDiff(false), 1400);
                }}
                className="flex items-center gap-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                {copiedDiff ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span className="font-sans text-[11px]">Copy Diff</span>
              </button>
            </div>
          </div>

          {/* Verified PR Banner (Appears when Approve & Push is clicked) */}
          <AnimatePresence>
            {pushState === "pushed" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="flex items-center justify-between border-b border-emerald-500/30 bg-emerald-500/10 px-4 py-2 font-mono text-xs text-emerald-300"
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  <span className="font-bold">
                    E2B Cloud Micro-VM Gate Passed (Exit Code 0)
                  </span>
                  <span className="text-zinc-400">•</span>
                  <span className="text-zinc-300">
                    Branch{" "}
                    <code className="text-white">
                      graft/modernize-hyper-gateway-8829
                    </code>{" "}
                    pushed cleanly
                  </span>
                </div>
                <span className="flex items-center gap-1 text-emerald-400 font-semibold">
                  <GitPullRequest className="h-3.5 w-3.5" />
                  <span>PR #142 Open</span>
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Code Diff Body: Split View vs Unified View */}
          <div className="flex-1 overflow-x-auto py-2 font-mono text-[11px] sm:text-xs leading-[1.65]">
            {viewMode === "split" ? (
              /* SIDE-BY-SIDE SPLIT DIFF TABLE (Matches Screenshot 5 100%) */
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#1B0F20]">
                {/* Left Pane: Original / Deprecated */}
                <div className="select-text">
                  {activeLines.map((line) => {
                    const isMod = line.type === "modified";
                    const matchesSearch =
                      searchQuery.trim().length > 0 &&
                      (line.keyName
                        ?.toLowerCase()
                        .includes(searchQuery.toLowerCase()) ||
                        line.oldVal
                          ?.toLowerCase()
                          .includes(searchQuery.toLowerCase()));

                    return (
                      <div
                        key={`left-${line.lineNum}`}
                        className={`flex items-center px-2 ${
                          matchesSearch
                            ? "bg-amber-500/25"
                            : isMod
                              ? "bg-[#2B0C17]/85"
                              : "hover:bg-[#130A18]/50"
                        }`}
                      >
                        <span className="w-7 shrink-0 text-right pr-2.5 text-[10px] text-zinc-600 select-none">
                          {line.lineNum}
                        </span>
                        <span
                          className={`w-4 shrink-0 text-center select-none ${
                            isMod
                              ? "text-red-400 font-bold"
                              : "text-transparent"
                          }`}
                        >
                          -
                        </span>
                        <div className="truncate">
                          {renderFormattedLineContent(line, "old")}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Right Pane: Modernized / Verified */}
                <div className="select-text">
                  {activeLines.map((line) => {
                    const isMod = line.type === "modified";
                    const matchesSearch =
                      searchQuery.trim().length > 0 &&
                      (line.keyName
                        ?.toLowerCase()
                        .includes(searchQuery.toLowerCase()) ||
                        line.newVal
                          ?.toLowerCase()
                          .includes(searchQuery.toLowerCase()));

                    return (
                      <div
                        key={`right-${line.lineNum}`}
                        className={`flex items-center px-2 ${
                          matchesSearch
                            ? "bg-amber-500/25"
                            : isMod
                              ? "bg-[#0A231B]/85"
                              : "hover:bg-[#130A18]/50"
                        }`}
                      >
                        <span className="w-7 shrink-0 text-right pr-2.5 text-[10px] text-zinc-600 select-none">
                          {line.lineNum}
                        </span>
                        <span
                          className={`w-4 shrink-0 text-center select-none ${
                            isMod
                              ? "text-emerald-400 font-bold"
                              : "text-transparent"
                          }`}
                        >
                          +
                        </span>
                        <div className="truncate">
                          {renderFormattedLineContent(line, "new")}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* UNIFIED DIFF VIEW */
              <div className="select-text">
                {activeLines.map((line) => {
                  if (line.type === "context") {
                    return (
                      <div
                        key={`uni-ctx-${line.lineNum}`}
                        className="flex items-center px-3 hover:bg-[#130A18]/50"
                      >
                        <span className="w-8 shrink-0 text-right pr-3 text-[10px] text-zinc-600 select-none">
                          {line.lineNum}
                        </span>
                        <span className="w-8 shrink-0 text-right pr-3 text-[10px] text-zinc-600 select-none">
                          {line.lineNum}
                        </span>
                        <span className="w-4 shrink-0" />
                        <div>{renderFormattedLineContent(line, "old")}</div>
                      </div>
                    );
                  }

                  return (
                    <React.Fragment key={`uni-mod-${line.lineNum}`}>
                      <div className="flex items-center px-3 bg-[#2B0C17]/85">
                        <span className="w-8 shrink-0 text-right pr-3 text-[10px] text-red-400/70 select-none">
                          {line.lineNum}
                        </span>
                        <span className="w-8 shrink-0 text-right pr-3 text-[10px] text-zinc-700 select-none" />
                        <span className="w-4 shrink-0 text-red-400 font-bold">
                          -
                        </span>
                        <div>{renderFormattedLineContent(line, "old")}</div>
                      </div>
                      <div className="flex items-center px-3 bg-[#0A231B]/85">
                        <span className="w-8 shrink-0 text-right pr-3 text-[10px] text-zinc-700 select-none" />
                        <span className="w-8 shrink-0 text-right pr-3 text-[10px] text-emerald-400/70 select-none">
                          {line.lineNum}
                        </span>
                        <span className="w-4 shrink-0 text-emerald-400 font-bold">
                          +
                        </span>
                        <div>{renderFormattedLineContent(line, "new")}</div>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT COLUMN: CHANGED FILES SIDEBAR (3 Cols) ── */}
        <aside className="col-span-12 lg:col-span-3 flex flex-col justify-between bg-[#0D0711] p-4">
          <div className="space-y-3.5">
            {/* Sidebar Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <span className="h-2 w-2 rounded-full bg-[#FF2A5F]" />
                <span>Changed Files (2)</span>
              </div>
              <span className="font-mono text-[11px] text-zinc-500">
                21 Staged
              </span>
            </div>

            {/* Filter Files Input */}
            <input
              type="text"
              readOnly
              placeholder="Filter files..."
              className="w-full rounded-xl border border-[#241429] bg-[#120A17] px-3 py-1.5 text-xs text-zinc-300 placeholder-zinc-500 outline-none"
            />

            {/* Staged File Pills */}
            <div className="space-y-2 pt-0.5">
              {/* File 1: package.json */}
              <div
                onClick={() => setSelectedFile("package.json")}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs transition-all cursor-pointer ${
                  selectedFile === "package.json"
                    ? "border border-[#FF2A5F]/60 bg-[#FF2A5F]/10 font-bold text-white shadow-[0_0_18px_rgba(255,42,95,0.15)]"
                    : "border border-[#221327] bg-[#120A17] text-zinc-400 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <FileCode className="h-3.5 w-3.5 shrink-0 text-[#FF2A5F]" />
                  <span className="truncate">package.json</span>
                </div>
                <div className="flex items-center gap-1 font-mono text-[11px] font-bold shrink-0">
                  <span className="text-emerald-400">+15</span>
                  <span className="text-red-400">-15</span>
                </div>
              </div>

              {/* File 2: app/api/gateway/route.ts */}
              <div
                onClick={() => setSelectedFile("app/api/gateway/route.ts")}
                className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs transition-all cursor-pointer ${
                  selectedFile === "app/api/gateway/route.ts"
                    ? "border border-[#FF2A5F]/60 bg-[#FF2A5F]/10 font-bold text-white shadow-[0_0_18px_rgba(255,42,95,0.15)]"
                    : "border border-[#221327] bg-[#120A17] text-zinc-400 hover:text-white"
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <FileCode className="h-3.5 w-3.5 shrink-0 text-[#FF2A5F]" />
                  <span className="truncate">app/api/gateway/route.ts</span>
                </div>
                <div className="flex items-center gap-1 font-mono text-[11px] font-bold shrink-0">
                  <span className="text-emerald-400">+6</span>
                  <span className="text-red-400">-6</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Repository & Branch Metadata Footer */}
          <div className="border-t border-[#1F1124] pt-3.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Repository:</span>
              <span className="font-mono font-bold text-white">
                hyper-gateway
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-500">Branch:</span>
              <span className="font-mono font-bold text-white">main</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
