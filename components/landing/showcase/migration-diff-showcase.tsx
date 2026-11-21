"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Columns,
  Copy,
  Cpu,
  ExternalLink,
  FileCode,
  FolderGit2,
  FolderOpen,
  GitBranch,
  RotateCcw,
  Rows,
  Search,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { VirtualCursor } from "./virtual-cursor";

// ─────────────────────────────────────────────────────────────────────────────
// SANITIZED REPOSITORY & MEANINGFUL DIFF DATA
// ─────────────────────────────────────────────────────────────────────────────
interface DemoRepoSummary {
  id: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language: string;
  healthScore: number;
  patchedCount: number;
  pendingCount: number;
  manifestTarget: string;
}

interface DiffRow {
  leftNum: number;
  rightNum: number;
  leftText: string;
  rightText: string;
  isModified?: boolean;
}

const DEMO_REPOS: DemoRepoSummary[] = [
  {
    id: "veridian-core-web",
    name: "veridian-core-web",
    fullName: "veridian-labs/veridian-core-web",
    defaultBranch: "main",
    language: "TypeScript",
    healthScore: 76,
    patchedCount: 15,
    pendingCount: 0,
    manifestTarget: "package.json / routes",
  },
  {
    id: "nova-edge-gateway",
    name: "nova-edge-gateway",
    fullName: "veridian-labs/nova-edge-gateway",
    defaultBranch: "main",
    language: "TypeScript",
    healthScore: 89,
    patchedCount: 7,
    pendingCount: 0,
    manifestTarget: "package.json / middleware",
  },
  {
    id: "prism-billing-api",
    name: "prism-billing-api",
    fullName: "veridian-labs/prism-billing-api",
    defaultBranch: "main",
    language: "TypeScript",
    healthScore: 90,
    patchedCount: 5,
    pendingCount: 2,
    manifestTarget: "package.json / webhooks",
  },
  {
    id: "helios-ledger-v4",
    name: "helios-ledger-v4",
    fullName: "veridian-labs/helios-ledger-v4",
    defaultBranch: "main",
    language: "TypeScript",
    healthScore: 93,
    patchedCount: 4,
    pendingCount: 0,
    manifestTarget: "package.json / workers",
  },
];

type DemoFilePath =
  | "package.json"
  | "app/api/workspaces/[workspaceId]/route.ts"
  | "lib/auth/session-guard.ts";

const DIFF_FILES: Record<
  DemoFilePath,
  { lines: DiffRow[]; isJson: boolean; changes: number }
> = {
  "package.json": {
    isJson: true,
    changes: 9,
    lines: [
      { leftNum: 1, rightNum: 1, leftText: "{", rightText: "{" },
      {
        leftNum: 2,
        rightNum: 2,
        leftText: '  "name": "veridian-core-web",',
        rightText: '  "name": "veridian-core-web",',
      },
      {
        leftNum: 3,
        rightNum: 3,
        leftText: '  "version": "0.1.0",',
        rightText: '  "version": "0.1.0",',
      },
      {
        leftNum: 4,
        rightNum: 4,
        leftText: '  "private": true,',
        rightText: '  "private": true,',
      },
      {
        leftNum: 5,
        rightNum: 5,
        leftText: '  "scripts": {',
        rightText: '  "scripts": {',
      },
      {
        leftNum: 6,
        rightNum: 6,
        leftText: '    "dev": "next dev",',
        rightText: '    "dev": "next dev",',
      },
      {
        leftNum: 7,
        rightNum: 7,
        leftText: '    "build": "next build",',
        rightText: '    "build": "next build",',
      },
      {
        leftNum: 8,
        rightNum: 8,
        leftText: '    "lint": "next lint"',
        rightText: '    "lint": "next lint"',
      },
      { leftNum: 9, rightNum: 9, leftText: "  },", rightText: "  }," },
      {
        leftNum: 10,
        rightNum: 10,
        leftText: '  "dependencies": {',
        rightText: '  "dependencies": {',
      },
      {
        leftNum: 11,
        rightNum: 11,
        leftText: '    "@ai-sdk/google": "4.0.8",',
        rightText: '    "@ai-sdk/google": "^4.0.114",',
        isModified: true,
      },
      {
        leftNum: 12,
        rightNum: 12,
        leftText: '    "@ai-sdk/openai": "4.0.7",',
        rightText: '    "@ai-sdk/openai": "^4.0.111",',
        isModified: true,
      },
      {
        leftNum: 13,
        rightNum: 13,
        leftText: '    "@ai-sdk/react": "4.0.16",',
        rightText: '    "@ai-sdk/react": "^4.0.170",',
        isModified: true,
      },
      {
        leftNum: 14,
        rightNum: 14,
        leftText: '    "@base-ui/react": "1.6.0",',
        rightText: '    "@base-ui/react": "^1.9.0",',
        isModified: true,
      },
      {
        leftNum: 15,
        rightNum: 15,
        leftText: '    "inngest": "3.22.0",',
        rightText: '    "inngest": "^3.29.4",',
        isModified: true,
      },
      {
        leftNum: 16,
        rightNum: 16,
        leftText: '    "next": "16.2.10",',
        rightText: '    "next": "^16.4.5",',
        isModified: true,
      },
      {
        leftNum: 17,
        rightNum: 17,
        leftText: '    "next-auth": "4.24.7",',
        rightText: '    "next-auth": "^4.24.15",',
        isModified: true,
      },
      {
        leftNum: 18,
        rightNum: 18,
        leftText: '    "typescript": "5.5.4",',
        rightText: '    "typescript": "^5.7.3",',
        isModified: true,
      },
      {
        leftNum: 19,
        rightNum: 19,
        leftText: '    "zod": "3.23.2",',
        rightText: '    "zod": "^3.24.1",',
        isModified: true,
      },
      {
        leftNum: 20,
        rightNum: 20,
        leftText: '    "react": "19.2.4",',
        rightText: '    "react": "19.2.4",',
      },
      {
        leftNum: 21,
        rightNum: 21,
        leftText: '    "react-dom": "19.2.4"',
        rightText: '    "react-dom": "19.2.4"',
      },
      { leftNum: 22, rightNum: 22, leftText: "  }", rightText: "  }" },
      { leftNum: 23, rightNum: 23, leftText: "}", rightText: "}" },
    ],
  },
  "app/api/workspaces/[workspaceId]/route.ts": {
    isJson: false,
    changes: 4,
    lines: [
      {
        leftNum: 1,
        rightNum: 1,
        leftText: 'import { NextRequest, NextResponse } from "next/server";',
        rightText: 'import { NextRequest, NextResponse } from "next/server";',
      },
      {
        leftNum: 2,
        rightNum: 2,
        leftText: 'import { headers } from "next/headers";',
        rightText: 'import { headers } from "next/headers";',
      },
      {
        leftNum: 3,
        rightNum: 3,
        leftText:
          'import { verifyWorkspaceSession } from "@/lib/auth/session-guard";',
        rightText:
          'import { verifyWorkspaceSession } from "@/lib/auth/session-guard";',
      },
      { leftNum: 4, rightNum: 4, leftText: "", rightText: "" },
      {
        leftNum: 5,
        rightNum: 5,
        leftText: "// Next.js 16 async dynamic route context & request APIs",
        rightText: "// Next.js 16 async dynamic route context & request APIs",
      },
      {
        leftNum: 6,
        rightNum: 6,
        leftText:
          "export async function POST(req: NextRequest, { params }: { params: { workspaceId: string } }) {",
        rightText:
          "export async function POST(req: NextRequest, ctx: { params: Promise<{ workspaceId: string }> }) {",
        isModified: true,
      },
      {
        leftNum: 7,
        rightNum: 7,
        leftText: "  const { workspaceId } = params;",
        rightText: "  const { workspaceId } = await ctx.params;",
        isModified: true,
      },
      {
        leftNum: 8,
        rightNum: 8,
        leftText: '  const traceId = headers().get("x-veridian-trace");',
        rightText:
          '  const traceId = (await headers()).get("x-veridian-trace");',
        isModified: true,
      },
      {
        leftNum: 9,
        rightNum: 9,
        leftText: "  const rawBody = new Buffer(await req.text());",
        rightText: '  const rawBody = Buffer.from(await req.text(), "utf-8");',
        isModified: true,
      },
      {
        leftNum: 10,
        rightNum: 10,
        leftText:
          "  const session = await verifyWorkspaceSession(workspaceId);",
        rightText:
          "  const session = await verifyWorkspaceSession(workspaceId);",
      },
      {
        leftNum: 11,
        rightNum: 11,
        leftText:
          "  return NextResponse.json({ ok: true, workspaceId, traceId, bytes: rawBody.byteLength, user: session.userId });",
        rightText:
          "  return NextResponse.json({ ok: true, workspaceId, traceId, bytes: rawBody.byteLength, user: session.userId });",
      },
      { leftNum: 12, rightNum: 12, leftText: "}", rightText: "}" },
    ],
  },
  "lib/auth/session-guard.ts": {
    isJson: false,
    changes: 2,
    lines: [
      {
        leftNum: 1,
        rightNum: 1,
        leftText: 'import { timingSafeEqual } from "crypto";',
        rightText: 'import { timingSafeEqual } from "crypto";',
      },
      {
        leftNum: 2,
        rightNum: 2,
        leftText: 'import { cookies } from "next/headers";',
        rightText: 'import { cookies } from "next/headers";',
      },
      { leftNum: 3, rightNum: 3, leftText: "", rightText: "" },
      {
        leftNum: 4,
        rightNum: 4,
        leftText: "export async function verifyWorkspaceSession(id: string) {",
        rightText: "export async function verifyWorkspaceSession(id: string) {",
      },
      {
        leftNum: 5,
        rightNum: 5,
        leftText: '  const token = cookies().get("veridian_session")?.value;',
        rightText:
          '  const token = (await cookies()).get("veridian_session")?.value;',
        isModified: true,
      },
      {
        leftNum: 6,
        rightNum: 6,
        leftText: "  if (!token || token !== process.env.SESSION_SECRET) {",
        rightText:
          '  if (!token || !timingSafeEqual(Buffer.from(token), Buffer.from(process.env.SESSION_SECRET || ""))) {',
        isModified: true,
      },
      {
        leftNum: 7,
        rightNum: 7,
        leftText: '    throw new Error("Unauthorized workspace session");',
        rightText: '    throw new Error("Unauthorized workspace session");',
      },
      { leftNum: 8, rightNum: 8, leftText: "  }", rightText: "  }" },
      {
        leftNum: 9,
        rightNum: 9,
        leftText: "  return { userId: id, authenticated: true };",
        rightText: "  return { userId: id, authenticated: true };",
      },
      { leftNum: 10, rightNum: 10, leftText: "}", rightText: "}" },
    ],
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// EXACT SYNTAX HIGHLIGHTER FROM MigrationReviewView.tsx
// ─────────────────────────────────────────────────────────────────────────────
function highlightMatch(
  text: string,
  query: string,
  baseClass: string,
): React.ReactNode {
  if (!query.trim()) {
    return <span className={baseClass}>{text}</span>;
  }
  const q = query.trim();
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <span className={baseClass}>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={i}
            className="bg-amber-400 text-black px-0.5 rounded font-bold not-italic"
          >
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </span>
  );
}

function renderSyntaxLine(
  text: string,
  isJson: boolean,
  codeSearch: string,
): React.ReactNode {
  if (!text) return " ";
  const elements: React.ReactNode[] = [];
  let remaining = text;
  let keyIndex = 0;

  if (isJson) {
    while (remaining.length > 0) {
      const keyMatch = remaining.match(/^(\s*)("([^"\\]|\\.)*")(\s*:)/);
      if (keyMatch) {
        if (keyMatch[1]) elements.push(keyMatch[1]);
        elements.push(
          <React.Fragment key={keyIndex++}>
            {highlightMatch(
              keyMatch[2],
              codeSearch,
              "text-sky-400 font-medium",
            )}
            {highlightMatch(keyMatch[4], codeSearch, "text-zinc-500")}
          </React.Fragment>,
        );
        remaining = remaining.slice(keyMatch[0].length);
        continue;
      }

      const strMatch = remaining.match(/^"([^"\\]|\\.)*"/);
      if (strMatch) {
        elements.push(
          <React.Fragment key={keyIndex++}>
            {highlightMatch(strMatch[0], codeSearch, "text-emerald-300")}
          </React.Fragment>,
        );
        remaining = remaining.slice(strMatch[0].length);
        continue;
      }

      const boolMatch = remaining.match(/^(true|false|null)\b/);
      if (boolMatch) {
        elements.push(
          <React.Fragment key={keyIndex++}>
            {highlightMatch(
              boolMatch[0],
              codeSearch,
              "text-purple-300 font-semibold",
            )}
          </React.Fragment>,
        );
        remaining = remaining.slice(boolMatch[0].length);
        continue;
      }

      const punctMatch = remaining.match(/^[{}[\]:,]/);
      if (punctMatch) {
        elements.push(
          <React.Fragment key={keyIndex++}>
            {highlightMatch(punctMatch[0], codeSearch, "text-zinc-400")}
          </React.Fragment>,
        );
        remaining = remaining.slice(punctMatch[0].length);
        continue;
      }

      const wsMatch = remaining.match(/^\s+/);
      if (wsMatch) {
        elements.push(wsMatch[0]);
        remaining = remaining.slice(wsMatch[0].length);
        continue;
      }

      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(remaining[0], codeSearch, "text-zinc-300")}
        </React.Fragment>,
      );
      remaining = remaining.slice(1);
    }
    return elements;
  }

  // TypeScript / JavaScript tokenizer
  while (remaining.length > 0) {
    const commentMatch = remaining.match(/^\/\/.*$/);
    if (commentMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(commentMatch[0], codeSearch, "text-zinc-500 italic")}
        </React.Fragment>,
      );
      break;
    }

    const strMatch = remaining.match(
      /^("([^"\\]|\\.)*"|'([^'\\]|\\.)*'|`([^`\\]|\\.)*`)/,
    );
    if (strMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(strMatch[0], codeSearch, "text-emerald-300")}
        </React.Fragment>,
      );
      remaining = remaining.slice(strMatch[0].length);
      continue;
    }

    const kwMatch = remaining.match(
      /^\b(import|export|from|const|let|var|function|async|await|return|throw|new|if|else|type|interface)\b/,
    );
    if (kwMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(
            kwMatch[0],
            codeSearch,
            "text-purple-400 font-semibold",
          )}
        </React.Fragment>,
      );
      remaining = remaining.slice(kwMatch[0].length);
      continue;
    }

    const typeMatch = remaining.match(
      /^\b(string|number|boolean|Promise|NextRequest|NextResponse|Buffer)\b/,
    );
    if (typeMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(
            typeMatch[0],
            codeSearch,
            "text-teal-300 font-medium",
          )}
        </React.Fragment>,
      );
      remaining = remaining.slice(typeMatch[0].length);
      continue;
    }

    const boolMatch = remaining.match(/^\b(true|false|null|undefined)\b/);
    if (boolMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(
            boolMatch[0],
            codeSearch,
            "text-amber-300 font-semibold",
          )}
        </React.Fragment>,
      );
      remaining = remaining.slice(boolMatch[0].length);
      continue;
    }

    const fnMatch = remaining.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*(?=\s*\()/);
    if (fnMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(fnMatch[0], codeSearch, "text-blue-300")}
        </React.Fragment>,
      );
      remaining = remaining.slice(fnMatch[0].length);
      continue;
    }

    const punctMatch = remaining.match(/^[{}[\]();,.:=<>+\-*/!&|?]/);
    if (punctMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(punctMatch[0], codeSearch, "text-zinc-400")}
        </React.Fragment>,
      );
      remaining = remaining.slice(punctMatch[0].length);
      continue;
    }

    const wsMatch = remaining.match(/^\s+/);
    if (wsMatch) {
      elements.push(wsMatch[0]);
      remaining = remaining.slice(wsMatch[0].length);
      continue;
    }

    const wordMatch = remaining.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*/);
    if (wordMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(wordMatch[0], codeSearch, "text-zinc-200")}
        </React.Fragment>,
      );
      remaining = remaining.slice(wordMatch[0].length);
      continue;
    }

    elements.push(
      <React.Fragment key={keyIndex++}>
        {highlightMatch(remaining[0], codeSearch, "text-zinc-300")}
      </React.Fragment>,
    );
    remaining = remaining.slice(1);
  }

  return elements;
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT (Pure Non-Interactive Autonomous Animation)
// ─────────────────────────────────────────────────────────────────────────────
export function MigrationDiffShowcase() {
  // DOM Refs for pixel-exact cursor targeting & scroll calibration
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mainScrollRef = React.useRef<HTMLDivElement>(null);
  const repoCard1Ref = React.useRef<HTMLDivElement>(null);
  const repoCard2Ref = React.useRef<HTMLDivElement>(null);
  const openFullStudioBtnRef = React.useRef<HTMLButtonElement>(null);

  const backBtnRef = React.useRef<HTMLButtonElement>(null);
  const codeSearchBoxRef = React.useRef<HTMLDivElement>(null);
  const splitBtnRef = React.useRef<HTMLButtonElement>(null);
  const unifiedBtnRef = React.useRef<HTMLButtonElement>(null);
  const pushPrBtnRef = React.useRef<HTMLButtonElement>(null);
  const copyDiffBtnRef = React.useRef<HTMLButtonElement>(null);
  const diffScrollRef = React.useRef<HTMLDivElement>(null);
  const filePkgRef = React.useRef<HTMLDivElement>(null);
  const fileRouteRef = React.useRef<HTMLDivElement>(null);
  const fileGuardRef = React.useRef<HTMLDivElement>(null);

  // Page & UI States
  const [pageView, setPageView] = React.useState<"main" | "review">("main");
  const [selectedRepoId, setSelectedRepoId] =
    React.useState<string>("veridian-core-web");

  // Review Page States
  const [selectedFile, setSelectedFile] =
    React.useState<DemoFilePath>("package.json");
  const [viewMode, setViewMode] = React.useState<"split" | "unified">("split");
  const [codeSearch, setCodeSearch] = React.useState("");
  const [pushState, setPushState] = React.useState<
    "idle" | "pushing" | "pushed"
  >("idle");
  const [copiedDiff, setCopiedDiff] = React.useState(false);

  // Calibrated Virtual Cursor State
  const [cursorPos, setCursorPos] = React.useState({ x: 35, y: 42 });
  const [isClicking, setIsClicking] = React.useState(false);
  const [cursorLabel, setCursorLabel] = React.useState<string | undefined>(
    undefined,
  );

  // Measure target element relative to containerRef with exact % math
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

      // Compute exact pointer tip coordinates inside container
      const targetPxX = eRect.left + eRect.width * offsetX - cRect.left;
      const targetPxY = eRect.top + eRect.height * offsetY - cRect.top;

      const x = (targetPxX / cRect.width) * 100;
      const y = (targetPxY / cRect.height) * 100;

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
  // MASTER FIXED AUTONOMOUS LOOP (Scroll-Before-Measure + Post-Paint rAF Sync)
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

    const smoothScroll = (
      scrollEl: HTMLElement | null,
      targetTop: number,
      durationMs = 750,
    ) =>
      new Promise<void>((resolve) => {
        if (!scrollEl || cancelled) {
          resolve();
          return;
        }
        const startTop = scrollEl.scrollTop;
        const maxScroll = Math.max(
          0,
          scrollEl.scrollHeight - scrollEl.clientHeight,
        );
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
          scrollEl.scrollTop = startTop + delta * eased;
          if (t < 1) {
            rafIds.push(requestAnimationFrame(step));
          } else {
            resolve();
          }
        };
        rafIds.push(requestAnimationFrame(step));
      });

    // Ensures targetEl is visible inside scrollEl before measuring & pointing cursor
    const pointAt = async (
      targetEl: HTMLElement | null | undefined,
      options?: {
        scrollContainer?: HTMLElement | null;
        offsetX?: number;
        offsetY?: number;
        label?: string;
      },
    ) => {
      if (cancelled || !targetEl) return false;
      const sc = options?.scrollContainer;
      if (sc) {
        const scRect = sc.getBoundingClientRect();
        const elRect = targetEl.getBoundingClientRect();
        const isAbove = elRect.top < scRect.top + 12;
        const isBelow = elRect.bottom > scRect.bottom - 12;
        if (isAbove || isBelow) {
          const desiredTop =
            sc.scrollTop +
            (elRect.top - scRect.top) -
            Math.max(16, (scRect.height - elRect.height) * 0.5);
          await smoothScroll(sc, desiredTop, 600);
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
        // ── PHASE 1: MIGRATION MAIN VIEW (Overview + Verification Cockpit) ──
        setPageView("main");
        setSelectedRepoId("veridian-core-web");
        setSelectedFile("package.json");
        setViewMode("split");
        setCodeSearch("");
        setPushState("idle");
        setCopiedDiff(false);
        setCursorLabel(undefined);

        await sleep(500);
        if (cancelled) break;
        if (mainScrollRef.current) mainScrollRef.current.scrollTop = 0;
        await nextTwoFrames();
        if (cancelled) break;

        // 1. Click second repository card to preview its E2B receipts
        await pointAt(repoCard2Ref.current, {
          scrollContainer: mainScrollRef.current,
          offsetX: 0.42,
          offsetY: 0.5,
          label: "Inspecting nova-edge-gateway",
        });
        await sleep(650);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setSelectedRepoId("nova-edge-gateway");
        await sleep(850);
        if (cancelled) break;

        // 2. Click back to veridian-core-web (15 staged patches)
        await pointAt(repoCard1Ref.current, {
          scrollContainer: mainScrollRef.current,
          offsetX: 0.42,
          offsetY: 0.5,
          label: "Selecting veridian-core-web",
        });
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setSelectedRepoId("veridian-core-web");
        await sleep(450);
        if (cancelled) break;

        // 3. Scroll if needed & click "Open Full Migration Diff Studio ->"
        await pointAt(openFullStudioBtnRef.current, {
          scrollContainer: mainScrollRef.current,
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Opening Full Diff Studio",
        });
        await sleep(700);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setCursorLabel(undefined);
        setPageView("review");

        // Wait for AnimatePresence transition (0.16s exit + 0.16s enter) to finish completely
        await sleep(460);
        if (cancelled) break;
        await nextTwoFrames();
        if (cancelled) break;

        // ── PHASE 2: MIGRATION REVIEW VIEW (package.json Split Diff) ──
        await pointAt(diffScrollRef.current, {
          offsetX: 0.52,
          offsetY: 0.48,
          label: "9 Deterministic Semver Upgrades",
        });
        await smoothScroll(diffScrollRef.current, 160, 850);
        if (cancelled) break;
        await sleep(600);
        if (cancelled) break;

        // Switch to Unified view
        await pointAt(unifiedBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Switching to Unified Diff",
        });
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setViewMode("unified");
        await sleep(1000);
        if (cancelled) break;

        // Switch back to Split view
        await pointAt(splitBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Restoring Side-by-Side Split",
        });
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setViewMode("split");
        await sleep(350);
        if (cancelled) break;

        // ── PHASE 3: SWITCH TO NEXT.JS 16 ROUTE CODEMOD + LIVE SEARCH ──
        await pointAt(fileRouteRef.current, {
          offsetX: 0.45,
          offsetY: 0.5,
          label: "Inspecting Next.js 16 Route Codemod",
        });
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setSelectedFile("app/api/workspaces/[workspaceId]/route.ts");
        if (diffScrollRef.current) diffScrollRef.current.scrollTop = 0;
        await sleep(750);
        if (cancelled) break;

        // Type "await" in Code Search bar for live amber <mark> matches
        const pointedSearch = await pointAt(codeSearchBoxRef.current, {
          offsetX: 0.38,
          offsetY: 0.5,
          label: "Searching async await edits",
        });
        if (pointedSearch) {
          await sleep(550);
          if (cancelled) break;
          await triggerClick();
          if (cancelled) break;
          const query = "await";
          for (let i = 1; i <= query.length; i++) {
            if (cancelled) break;
            setCodeSearch(query.slice(0, i));
            await sleep(85);
          }
          await sleep(1000);
          if (cancelled) break;
          setCodeSearch("");
        }

        // Click lib/auth/session-guard.ts
        await pointAt(fileGuardRef.current, {
          offsetX: 0.45,
          offsetY: 0.5,
          label: "Inspecting session-guard.ts",
        });
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setSelectedFile("lib/auth/session-guard.ts");
        await sleep(950);
        if (cancelled) break;

        // Return to package.json & click Copy Diff
        await pointAt(filePkgRef.current, {
          offsetX: 0.45,
          offsetY: 0.5,
          label: "Reviewing package.json",
        });
        await sleep(550);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setSelectedFile("package.json");
        await sleep(350);
        if (cancelled) break;

        await pointAt(copyDiffBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Copying verified diff",
        });
        await sleep(550);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setCopiedDiff(true);
        await sleep(600);
        if (cancelled) break;
        setCopiedDiff(false);

        // ── PHASE 4: APPROVE & PUSH TO GITHUB ──
        await pointAt(pushPrBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Approving & Pushing PR",
        });
        await sleep(600);
        if (cancelled) break;
        await triggerClick();
        if (cancelled) break;
        setPushState("pushing");
        setCursorLabel("Verifying in E2B Micro-VM...");
        await sleep(1050);
        if (cancelled) break;
        setPushState("pushed");
        setCursorLabel("GitHub PR #142 Opened");
        await sleep(1300);
        if (cancelled) break;

        // ── PHASE 5: CLICK BACK TO MIGRATION STUDIO & REPEAT ──
        await pointAt(backBtnRef.current, {
          offsetX: 0.5,
          offsetY: 0.5,
          label: "Returning to Migration Studio",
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

  const activeRepo =
    DEMO_REPOS.find((r) => r.id === selectedRepoId) || DEMO_REPOS[0];
  const activeFileData = DIFF_FILES[selectedFile];

  const matchCount = React.useMemo(() => {
    if (!codeSearch.trim()) return 0;
    const q = codeSearch.toLowerCase();
    return activeFileData.lines.filter(
      (l) =>
        l.leftText.toLowerCase().includes(q) ||
        l.rightText.toLowerCase().includes(q),
    ).length;
  }, [codeSearch, activeFileData]);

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

      <AnimatePresence mode="wait">
        {pageView === "main" ? (
          /* ═════════════════════════════════════════════════════════════════ */
          /* PAGE 1: MIGRATION MAIN VIEW (Exact MigrationMainView.tsx)         */
          /* ═════════════════════════════════════════════════════════════════ */
          <motion.div
            key="migration-main"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            ref={mainScrollRef}
            className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 scrollbar-thin"
          >
            {/* Header Row */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/60 pb-3.5">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-crimson shadow-crimson-glow shrink-0" />
                  <span className="text-[10px] font-mono uppercase tracking-wider text-crimson">
                    Modernization Studio
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-foreground font-mono truncate">
                  Code Migration &amp; PR Diff Studio
                </h2>
                <p className="text-[11px] text-muted-foreground font-sans line-clamp-1">
                  Review AI-modernized code diffs, verify E2B sandbox receipts,
                  and push approved pull requests.
                </p>
              </div>

              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border/70 bg-card/75 backdrop-blur-md text-[10.5px] font-mono font-bold text-muted-foreground shadow-sm shrink-0">
                <Cpu className="h-3.5 w-3.5 text-crimson" />
                <span>Autonomous Pipelines</span>
              </div>
            </div>

            {/* 2-Column Layout: Left Repos List (7) + Right Verification Cockpit (5) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start">
              {/* LEFT: Search & Repo Cards */}
              <div className="md:col-span-7 space-y-2.5 min-w-0">
                <div className="relative w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <div className="w-full h-8 rounded-xl border border-border/80 bg-card/75 backdrop-blur-md pl-8 pr-3 text-[11px] text-muted-foreground flex items-center truncate">
                    Filter repositories by name, owner, or language...
                  </div>
                </div>

                <div className="space-y-2">
                  {DEMO_REPOS.map((repo, idx) => {
                    const isSelected = repo.id === selectedRepoId;
                    return (
                      <div
                        key={repo.id}
                        ref={
                          idx === 0
                            ? repoCard1Ref
                            : idx === 1
                              ? repoCard2Ref
                              : undefined
                        }
                        className={cn(
                          "rounded-2xl border p-3 transition-all flex items-center justify-between gap-2.5 backdrop-blur-xl",
                          isSelected
                            ? "border-crimson/60 bg-card/90 shadow-crimson-glow"
                            : "border-border/70 bg-card/75",
                        )}
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="h-7 w-7 rounded-lg border border-border/70 bg-secondary/60 flex items-center justify-center text-crimson shrink-0">
                              <FolderGit2 className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-[11.5px] font-bold text-foreground font-mono truncate">
                                {repo.fullName}
                              </h3>
                              <div className="flex items-center gap-1.5 text-[9.5px] text-muted-foreground font-mono">
                                <span className="inline-flex items-center gap-0.5">
                                  <GitBranch className="h-2.5 w-2.5" />
                                  {repo.defaultBranch}
                                </span>
                                <span>•</span>
                                <span>{repo.language}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-border/60 bg-secondary/50 text-[9.5px] font-mono text-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              <span>{repo.patchedCount} Staged Patches</span>
                            </span>
                            {repo.pendingCount > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md border border-border/60 bg-secondary/50 text-[9.5px] font-mono text-muted-foreground">
                                {repo.pendingCount} Pending
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[10px] font-mono font-bold">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span>{repo.healthScore}% Health</span>
                          </div>

                          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border border-border/70 bg-secondary/60 text-[10px] font-mono font-bold text-muted-foreground">
                            <span>Review Diff</span>
                            <ArrowRight className="h-3 w-3 text-crimson" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* RIGHT: Verification Cockpit Card */}
              <div className="md:col-span-5 min-w-0">
                <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-3.5 shadow-2xl space-y-3.5">
                  <div className="flex items-start justify-between gap-2 border-b border-border/60 pb-2.5">
                    <div className="space-y-0.5 min-w-0">
                      <span className="text-[9px] font-mono uppercase tracking-wider text-crimson font-bold block">
                        Staged in Database
                      </span>
                      <h3 className="text-[11.5px] font-extrabold text-foreground font-mono truncate">
                        {activeRepo.fullName}
                      </h3>
                      <p className="text-[10px] text-muted-foreground font-sans leading-snug">
                        Verified diffs staged locally awaiting human review.
                      </p>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border border-crimson/30 bg-crimson/10 text-crimson text-[9.5px] font-mono font-bold">
                      <Code2 className="h-2.5 w-2.5" />
                      <span>AI Staged</span>
                    </span>
                  </div>

                  {/* 3 Stat Tiles */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="rounded-xl border border-border/60 bg-secondary/50 p-2 space-y-0.5 min-w-0">
                      <span className="text-[8.5px] font-mono text-muted-foreground uppercase block truncate">
                        Staged
                      </span>
                      <p className="text-sm font-bold text-emerald-400 font-mono">
                        +{activeRepo.patchedCount}
                      </p>
                      <p className="text-[8.5px] text-muted-foreground font-mono truncate">
                        Additions
                      </p>
                    </div>

                    <div className="rounded-xl border border-border/60 bg-secondary/50 p-2 space-y-0.5 min-w-0">
                      <span className="text-[8.5px] font-mono text-muted-foreground uppercase block truncate">
                        Deprecated
                      </span>
                      <p className="text-sm font-bold text-crimson font-mono">
                        -{activeRepo.patchedCount}
                      </p>
                      <p className="text-[8.5px] text-muted-foreground font-mono truncate">
                        Removals
                      </p>
                    </div>

                    <div className="rounded-xl border border-border/60 bg-secondary/50 p-2 space-y-0.5 min-w-0">
                      <span className="text-[8.5px] font-mono text-muted-foreground uppercase block truncate">
                        Sandbox
                      </span>
                      <p className="text-sm font-bold text-emerald-400 font-mono">
                        Exit 0
                      </p>
                      <p className="text-[8.5px] text-muted-foreground font-mono truncate">
                        E2B VM
                      </p>
                    </div>
                  </div>

                  {/* Automated Verification Receipts */}
                  <div className="space-y-1.5 rounded-xl border border-border/60 bg-secondary/40 p-2.5">
                    <h4 className="text-[10.5px] font-bold text-foreground font-mono flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <span className="truncate">
                        Automated Verification Receipts
                      </span>
                    </h4>
                    <div className="space-y-1 text-[10px] font-mono">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">
                          Container:
                        </span>
                        <span className="text-emerald-400 font-semibold truncate">
                          E2B Micro-VM (Exit 0)
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">
                          AST Check:
                        </span>
                        <span className="text-emerald-400 font-semibold">
                          0 syntax errors
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Targets:</span>
                        <span className="text-foreground font-semibold truncate">
                          {activeRepo.manifestTarget}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Open Full Diff Studio CTA */}
                  <button
                    ref={openFullStudioBtnRef}
                    type="button"
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-crimson bg-crimson text-white text-[11px] font-extrabold shadow-crimson-glow"
                  >
                    <span className="truncate">
                      Open Full Migration Diff Studio
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          /* ═════════════════════════════════════════════════════════════════ */
          /* PAGE 2: MIGRATION REVIEW VIEW (Exact MigrationReviewView.tsx)     */
          /* ═════════════════════════════════════════════════════════════════ */
          <motion.div
            key="migration-review"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 flex-1 flex flex-col h-full overflow-hidden bg-transparent"
          >
            {/* TOP INLINE ACTION BAR (Single-line locked, zero layout shift) */}
            <div className="px-3.5 pt-3 pb-2.5 flex flex-nowrap items-center gap-2 shrink-0 overflow-hidden">
              {/* Left: ChevronLeft + Breadcrumb (flex-1 min-w-0 absorbs overflow & truncates cleanly) */}
              <div className="flex flex-1 min-w-0 items-center gap-1.5 text-[11px] font-mono overflow-hidden">
                <button
                  ref={backBtnRef}
                  type="button"
                  className="inline-flex items-center justify-center h-7 w-7 rounded-lg border border-border/70 bg-card/75 backdrop-blur-md text-foreground shrink-0"
                >
                  <ChevronLeft className="h-3.5 w-3.5 text-crimson" />
                </button>
                <span className="text-muted-foreground shrink-0">/</span>
                <span className="text-muted-foreground font-semibold truncate max-w-[105px] shrink-0 hidden sm:inline">
                  {activeRepo.name}
                </span>
                <span className="text-muted-foreground shrink-0 hidden sm:inline">
                  /
                </span>
                <span className="text-foreground font-bold truncate min-w-0 flex-1">
                  {selectedFile}
                </span>
              </div>

              {/* Center: Live Search Within Code (Fixed width & position, never shifts) */}
              <div
                ref={codeSearchBoxRef}
                className={cn(
                  "relative flex items-center h-7 w-[140px] rounded-lg border bg-card/75 backdrop-blur-md px-2 text-[10.5px] shrink-0",
                  codeSearch ? "border-crimson" : "border-border/80",
                )}
              >
                <Search className="h-3 w-3 text-muted-foreground shrink-0 mr-1.5" />
                <span className="truncate flex-1 text-left">
                  {codeSearch ? (
                    <span className="text-foreground font-mono">
                      {codeSearch}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      Search code...
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-1 text-[9.5px] font-mono text-muted-foreground shrink-0 ml-1">
                  {codeSearch && (
                    <span className="text-amber-400 font-bold">
                      {matchCount}
                    </span>
                  )}
                  <span>⌘F</span>
                </div>
              </div>

              {/* Right: [ Split | Unified ] + Approve & Push to GitHub (Locked on same line) */}
              <div className="flex items-center gap-1.5 shrink-0">
                <div className="flex items-center p-0.5 rounded-lg border border-border/70 bg-card/75 backdrop-blur-md shrink-0">
                  <button
                    ref={splitBtnRef}
                    type="button"
                    className={cn(
                      "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono font-bold transition-all whitespace-nowrap",
                      viewMode === "split"
                        ? "bg-crimson text-white shadow-crimson-glow"
                        : "text-muted-foreground",
                    )}
                  >
                    <Columns className="h-3 w-3" />
                    <span>Split</span>
                  </button>

                  <button
                    ref={unifiedBtnRef}
                    type="button"
                    className={cn(
                      "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-mono font-bold transition-all whitespace-nowrap",
                      viewMode === "unified"
                        ? "bg-crimson text-white shadow-crimson-glow"
                        : "text-muted-foreground",
                    )}
                  >
                    <Rows className="h-3 w-3" />
                    <span>Unified</span>
                  </button>
                </div>

                {pushState === "pushed" ? (
                  <div className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500 text-white text-[10px] font-mono font-bold shadow-[0_0_12px_rgba(16,185,129,0.35)] whitespace-nowrap shrink-0">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>View GitHub PR</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </div>
                ) : (
                  <button
                    ref={pushPrBtnRef}
                    type="button"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-crimson bg-crimson text-white text-[10px] font-mono font-bold shadow-crimson-glow whitespace-nowrap shrink-0"
                  >
                    {pushState === "pushing" ? (
                      <>
                        <RotateCcw className="h-3 w-3 animate-spin" />
                        <span>Pushing PR...</span>
                      </>
                    ) : (
                      <>
                        <span>Approve &amp; Push to GitHub</span>
                        <ExternalLink className="h-3 w-3" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* 2-PANE STAGE: Main Code Box + Corner-Attached Right Sidebar */}
            <div className="flex-1 flex overflow-hidden px-3.5 pb-3.5 relative min-h-0">
              {/* MAIN FULL-HEIGHT CODE BOX */}
              <div className="flex-1 flex flex-col h-full overflow-hidden rounded-lg border border-border/70 bg-card/85 backdrop-blur-xl shadow-2xl min-w-0">
                {/* Slim File Header */}
                <div className="h-9 border-b border-border/70 bg-secondary/50 px-3 flex items-center justify-between gap-2 shrink-0 text-xs font-mono">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <FileCode className="h-3.5 w-3.5 text-crimson shrink-0" />
                    <span className="font-bold text-foreground truncate text-[11px]">
                      {selectedFile}
                    </span>
                    <Copy className="h-3 w-3 text-zinc-500 shrink-0" />
                  </div>

                  <div className="flex items-center gap-2 shrink-0 text-[10.5px]">
                    <div className="flex items-center gap-1">
                      <span className="text-emerald-400 font-bold">
                        +{activeFileData.changes}
                      </span>
                      <span className="text-rose-400 font-bold">
                        -{activeFileData.changes}
                      </span>
                    </div>
                    <span className="text-zinc-600">|</span>
                    <button
                      ref={copyDiffBtnRef}
                      type="button"
                      className="inline-flex items-center gap-1 text-zinc-400"
                    >
                      {copiedDiff ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      <span className="text-[10px]">
                        {copiedDiff ? "Copied" : "Copy Diff"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Synchronized Scrollable Diff Body */}
                <div
                  ref={diffScrollRef}
                  className="flex-1 overflow-y-auto overflow-x-hidden font-mono text-[10.5px] leading-[1.6] scrollbar-thin"
                >
                  {viewMode === "split" ? (
                    <div className="min-w-full">
                      {activeFileData.lines.map((line, idx) => {
                        const isMod = Boolean(line.isModified);
                        return (
                          <div
                            key={idx}
                            className={cn(
                              "grid grid-cols-2",
                              isMod && "bg-rose-950/15",
                            )}
                          >
                            {/* Left: Original */}
                            <div
                              className={cn(
                                "flex items-center pr-2 border-r border-[#1F1424] min-w-0",
                                isMod
                                  ? "bg-rose-950/25 text-rose-300 font-medium"
                                  : "text-zinc-300",
                              )}
                            >
                              <div className="w-9 h-6 flex items-center justify-between px-1.5 text-[10px] text-zinc-600 bg-black/20 shrink-0">
                                <span>{line.leftNum}</span>
                                <span
                                  className={
                                    isMod
                                      ? "text-rose-500 font-bold"
                                      : "opacity-0"
                                  }
                                >
                                  -
                                </span>
                              </div>
                              <div className="pl-2 py-0.5 truncate whitespace-pre">
                                {renderSyntaxLine(
                                  line.leftText,
                                  activeFileData.isJson,
                                  codeSearch,
                                )}
                              </div>
                            </div>

                            {/* Right: Modernized */}
                            <div
                              className={cn(
                                "flex items-center pr-2 min-w-0",
                                isMod
                                  ? "bg-emerald-950/25 text-emerald-300 font-medium"
                                  : "text-zinc-300",
                              )}
                            >
                              <div className="w-9 h-6 flex items-center justify-between px-1.5 text-[10px] text-zinc-600 bg-black/20 shrink-0">
                                <span>{line.rightNum}</span>
                                <span
                                  className={
                                    isMod
                                      ? "text-emerald-500 font-bold"
                                      : "opacity-0"
                                  }
                                >
                                  +
                                </span>
                              </div>
                              <div className="pl-2 py-0.5 truncate whitespace-pre">
                                {renderSyntaxLine(
                                  line.rightText,
                                  activeFileData.isJson,
                                  codeSearch,
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* UNIFIED VIEW */
                    <div className="min-w-full">
                      {activeFileData.lines.map((line, idx) =>
                        line.isModified ? (
                          <React.Fragment key={idx}>
                            <div className="flex items-center pr-2 bg-rose-950/25 text-rose-300 font-medium">
                              <div className="w-9 h-6 flex items-center justify-between px-1.5 text-[10px] text-zinc-600 bg-black/20 shrink-0">
                                <span>{line.leftNum}</span>
                                <span className="text-rose-500 font-bold">
                                  -
                                </span>
                              </div>
                              <div className="pl-2.5 py-0.5 truncate whitespace-pre">
                                {renderSyntaxLine(
                                  line.leftText,
                                  activeFileData.isJson,
                                  codeSearch,
                                )}
                              </div>
                            </div>

                            <div className="flex items-center pr-2 bg-emerald-950/25 text-emerald-300 font-medium">
                              <div className="w-9 h-6 flex items-center justify-between px-1.5 text-[10px] text-zinc-600 bg-black/20 shrink-0">
                                <span>{line.rightNum}</span>
                                <span className="text-emerald-500 font-bold">
                                  +
                                </span>
                              </div>
                              <div className="pl-2.5 py-0.5 truncate whitespace-pre">
                                {renderSyntaxLine(
                                  line.rightText,
                                  activeFileData.isJson,
                                  codeSearch,
                                )}
                              </div>
                            </div>
                          </React.Fragment>
                        ) : (
                          <div
                            key={idx}
                            className="flex items-center pr-2 text-zinc-300"
                          >
                            <div className="w-9 h-6 flex items-center justify-between px-1.5 text-[10px] text-zinc-600 bg-black/20 shrink-0">
                              <span>{line.leftNum}</span>
                              <span className="opacity-0"> </span>
                            </div>
                            <div className="pl-2.5 py-0.5 truncate whitespace-pre">
                              {renderSyntaxLine(
                                line.leftText,
                                activeFileData.isJson,
                                codeSearch,
                              )}
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT CHANGED FILES SIDEBAR (Exact MigrationReviewView.tsx) */}
              <aside className="hidden md:flex w-[185px] min-w-[185px] ml-2.5 border border-[#261829] bg-[#0E0812] h-full flex-col relative shrink-0 rounded-lg shadow-2xl">
                {/* Centered Sticking Edge Collapse Tab */}
                <div className="absolute -left-3.5 top-1/2 -translate-y-1/2 z-30 h-11 w-3.5 rounded-l-lg border border-r-0 border-[#28192D] bg-[#140D18] flex items-center justify-center shadow-[0_0_15px_rgba(0,0,0,0.7)]">
                  <ChevronRight className="h-3 w-3 text-[#FF2A5F]" />
                </div>

                {/* Sidebar Header */}
                <div className="h-9 border-b border-[#261829] px-2.5 flex items-center justify-between shrink-0 bg-[#120A15] rounded-t-lg">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="h-2 w-2 rounded-full bg-[#FF2A5F] shadow-[0_0_8px_#FF2A5F] shrink-0" />
                    <h3 className="text-[10.5px] font-bold text-white tracking-tight truncate">
                      Changed Files (3)
                    </h3>
                  </div>
                  <span className="text-[9px] font-mono text-zinc-400 shrink-0">
                    15 Staged
                  </span>
                </div>

                {/* Filter Files Input */}
                <div className="p-2 border-b border-[#261829] shrink-0">
                  <div className="w-full h-7 rounded-lg border border-[#28192D] bg-[#140D18] px-2 text-[10.5px] text-zinc-500 flex items-center">
                    Filter files...
                  </div>
                </div>

                {/* Hierarchical Folder & File Tree */}
                <div className="flex-1 overflow-y-auto p-1.5 font-mono text-[10.5px] space-y-0.5 scrollbar-thin">
                  {/* Root file: package.json */}
                  <div
                    ref={filePkgRef}
                    className={cn(
                      "flex items-center justify-between py-1.5 px-2 rounded-xl transition-all",
                      selectedFile === "package.json"
                        ? "border border-[#FF2A5F]/70 bg-[#1E0D1F] text-white shadow-[0_0_10px_rgba(255,42,95,0.25)]"
                        : "border border-transparent text-zinc-300",
                    )}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <FileCode className="h-3.5 w-3.5 text-[#FF2A5F] shrink-0" />
                      <span className="truncate font-medium">package.json</span>
                    </div>
                    <div className="flex items-center gap-0.5 text-[9.5px] shrink-0 ml-1">
                      <span className="text-emerald-400 font-bold">+9</span>
                      <span className="text-rose-400 font-bold">-9</span>
                    </div>
                  </div>

                  {/* Folder: app/api */}
                  <div className="flex items-center justify-between py-1 px-1.5 text-zinc-300">
                    <div className="flex items-center gap-1 min-w-0">
                      <ChevronDown className="h-3 w-3 text-zinc-400 shrink-0" />
                      <FolderOpen className="h-3.5 w-3.5 text-[#FF2A5F] shrink-0" />
                      <span className="truncate">app/api</span>
                    </div>
                    <div className="flex items-center gap-0.5 text-[9.5px] shrink-0">
                      <span className="text-emerald-400 font-bold">+4</span>
                      <span className="text-rose-400 font-bold">-4</span>
                    </div>
                  </div>

                  <div
                    ref={fileRouteRef}
                    className={cn(
                      "flex items-center justify-between py-1.5 pl-5 pr-2 rounded-xl transition-all",
                      selectedFile ===
                        "app/api/workspaces/[workspaceId]/route.ts"
                        ? "border border-[#FF2A5F]/70 bg-[#1E0D1F] text-white shadow-[0_0_10px_rgba(255,42,95,0.25)]"
                        : "border border-transparent text-zinc-300",
                    )}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <FileCode className="h-3.5 w-3.5 text-[#FF2A5F] shrink-0" />
                      <span className="truncate font-medium">route.ts</span>
                    </div>
                    <div className="flex items-center gap-0.5 text-[9.5px] shrink-0 ml-1">
                      <span className="text-emerald-400 font-bold">+4</span>
                      <span className="text-rose-400 font-bold">-4</span>
                    </div>
                  </div>

                  {/* Folder: lib/auth */}
                  <div className="flex items-center justify-between py-1 px-1.5 text-zinc-300">
                    <div className="flex items-center gap-1 min-w-0">
                      <ChevronDown className="h-3 w-3 text-zinc-400 shrink-0" />
                      <FolderOpen className="h-3.5 w-3.5 text-[#FF2A5F] shrink-0" />
                      <span className="truncate">lib/auth</span>
                    </div>
                    <div className="flex items-center gap-0.5 text-[9.5px] shrink-0">
                      <span className="text-emerald-400 font-bold">+2</span>
                      <span className="text-rose-400 font-bold">-2</span>
                    </div>
                  </div>

                  <div
                    ref={fileGuardRef}
                    className={cn(
                      "flex items-center justify-between py-1.5 pl-5 pr-2 rounded-xl transition-all",
                      selectedFile === "lib/auth/session-guard.ts"
                        ? "border border-[#FF2A5F]/70 bg-[#1E0D1F] text-white shadow-[0_0_10px_rgba(255,42,95,0.25)]"
                        : "border border-transparent text-zinc-300",
                    )}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <FileCode className="h-3.5 w-3.5 text-[#FF2A5F] shrink-0" />
                      <span className="truncate font-medium">
                        session-guard.ts
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 text-[9.5px] shrink-0 ml-1">
                      <span className="text-emerald-400 font-bold">+2</span>
                      <span className="text-rose-400 font-bold">-2</span>
                    </div>
                  </div>
                </div>

                {/* Sidebar Footer: Repository & Branch ONLY */}
                <div className="p-2 border-t border-[#261829] bg-[#120A15] text-[10px] font-mono space-y-1 shrink-0 rounded-b-lg">
                  <div className="flex items-center justify-between text-zinc-400 gap-2">
                    <span className="text-zinc-500">Repository:</span>
                    <span className="text-white font-bold truncate">
                      {activeRepo.name}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-400 gap-2">
                    <span className="text-zinc-500">Branch:</span>
                    <span className="text-zinc-300 font-semibold">
                      {activeRepo.defaultBranch}
                    </span>
                  </div>
                </div>
              </aside>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
