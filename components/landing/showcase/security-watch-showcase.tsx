"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  ExternalLink,
  FileCode,
  GitBranch,
  GitPullRequest,
  Newspaper,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { VirtualCursor } from "./virtual-cursor";

interface NewsCardItem {
  id: string;
  pkg: string;
  bannerType: "apache" | "windows" | "matrix" | "outlook" | "php" | "shield";
  source: string;
  timeAgo: string;
  title: string;
  summary: string;
  safeVersion: string;
}

const NEWS_FEED: NewsCardItem[] = [
  {
    id: "n1",
    pkg: "next",
    bannerType: "apache",
    source: "The Hacker News",
    timeAgo: "11 hours ago",
    title:
      "Critical HTTP/2 Frame Flaw Could Let Unauthenticated Attackers Execute Code...",
    summary:
      "Upstream runtime patch resolves a critical HTTP/2 frame parsing flaw affecting edge proxies...",
    safeVersion: "16.4.1",
  },
  {
    id: "n2",
    pkg: "next",
    bannerType: "windows",
    source: "Forbes",
    timeAgo: "1 day ago",
    title:
      "Security Advisories Confirm Active Exploitation Of Edge Gateway Zero-Day",
    summary:
      "Incident response teams confirmed active exploitation targeting unpatched SSR boundaries...",
    safeVersion: "16.4.1",
  },
  {
    id: "n3",
    pkg: "next",
    bannerType: "matrix",
    source: "Krebs on Security",
    timeAgo: "1 day ago",
    title: "Monthly Patch Rollup Fixes Nearly 1,100 Security Vulnerabilities",
    summary:
      "Upstream maintainers rolled out a four-digit patch drop addressing memory and cache boundary flaws...",
    safeVersion: "16.4.1",
  },
  {
    id: "n4",
    pkg: "next",
    bannerType: "outlook",
    source: "SecurityWeek",
    timeAgo: "1 day ago",
    title: "Exploited SSR Boundary Zero-Day Among 1,094 Flaws Patched Upstream",
    summary:
      "October's coordinated release patches over 1,000 vulnerabilities, including an actively exploited...",
    safeVersion: "16.4.1",
  },
  {
    id: "n5",
    pkg: "next-auth",
    bannerType: "shield",
    source: "Huntress",
    timeAgo: "3 weeks ago",
    title:
      "Rapid Response: OAuth Normalizer Critical Bypass Vulnerabilities (CVE-2026-10998)...",
    summary:
      "Two critical auth bypass flaws leaked prior to patch release can allow account takeover...",
    safeVersion: "4.24.15",
  },
  {
    id: "n6",
    pkg: "next-auth",
    bannerType: "php",
    source: "Qualys",
    timeAgo: "3 weeks ago",
    title: "Session Guard: Find, Mitigate, and Patch Homoglyph Bypass | Qualys",
    summary:
      "Advisory covers critical vulnerabilities in email Unicode normalization routines across edge...",
    safeVersion: "4.24.15",
  },
];

const REPOSITORIES = [
  {
    id: "veridian-core-web",
    name: "veridian-labs/veridian-core-web",
    manifest: "package.json",
    riskScore: 80,
    vulnerableCount: 3,
    packagesCount: 57,
    upgrades: 4,
    downgrades: 0,
    leaveAsIs: 4,
    checkedAgo: "2 days ago",
  },
  {
    id: "nova-edge-gateway",
    name: "veridian-labs/nova-edge-gateway",
    manifest: "package.json",
    riskScore: 55,
    vulnerableCount: 2,
    packagesCount: 37,
    upgrades: 2,
    downgrades: 0,
    leaveAsIs: 2,
    checkedAgo: "3 days ago",
  },
  {
    id: "prism-billing-api",
    name: "veridian-labs/prism-billing-api",
    manifest: "package.json",
    riskScore: 55,
    vulnerableCount: 2,
    packagesCount: 53,
    upgrades: 2,
    downgrades: 0,
    leaveAsIs: 2,
    checkedAgo: "3 days ago",
  },
  {
    id: "helios-ledger-v4",
    name: "veridian-labs/helios-ledger-v4",
    manifest: "package.json",
    riskScore: 55,
    vulnerableCount: 2,
    packagesCount: 53,
    upgrades: 2,
    downgrades: 0,
    leaveAsIs: 2,
    checkedAgo: "4 days ago",
  },
];

const ADVISORIES_GRID = [
  {
    code: "next: GHSA-2464-fhr4-w9xw",
    desc: "Next.js Unauthenticated Remote Code Execution in Image Optimization API when SVG files are used",
    upgrade: "16.4.1",
  },
  {
    code: "next: GHSA-2xp9-vwfh-vxw4",
    desc: "Next.js Unauthenticated Remote Code Execution in Image Optimization API when AVIF files are used",
    upgrade: "16.4.1",
  },
  {
    code: "next: GHSA-673q-mjm6-r5xr",
    desc: "Next.js Unauthenticated Remote Code Execution in 'use cache' functions returning typed arrays",
    upgrade: "16.4.1",
  },
  {
    code: "next: GHSA-p293-qw3h-jr36",
    desc: "Next.js Unauthenticated Remote Code Execution on windows-hosted servers",
    upgrade: "16.4.1",
  },
  {
    code: "next: GHSA-vcvr-r3jv-pc5j",
    desc: "Next.js Remote Code Execution in next/og ImageResponse",
    upgrade: "16.4.1",
  },
  {
    code: "next-auth: GHSA-7rqj-j65f-68wh",
    desc: "Auth.js Email normalizer validates the address before Unicode normalization, allowing a homoglyph @ bypass",
    upgrade: "4.24.15",
  },
];

const MATCHED_ADVISORIES_LIST = [
  {
    id: "GHSA-2464-fhr4-w9xw",
    title:
      "Next.js: Unauthenticated Remote Code Execution in Image Optimization API when SVG files are used",
  },
  {
    id: "GHSA-2xp9-vwfh-vxw4",
    title:
      "Next.js: Unauthenticated Remote Code Execution in Image Optimization API when AVIF files are used",
  },
  {
    id: "GHSA-39w2-rjm5-chcv",
    title:
      "Next.js has information disclosure in development server's Model Context Protocol endpoint",
  },
];

const CLEAN_PACKAGE_ROWS = [
  {
    name: "@types/bcryptjs",
    version: "2.4.6",
    upgradeTo: "3.0.0",
    note: "Upgrade to 3.0.0 (earliest verified patched release resolving 0 advisory/advisories).",
  },
  {
    name: "@ai-sdk/openai",
    version: "4.0.7",
    upgradeTo: null,
    note: "No active CVEs reported against 4.0.7 (latest available is 4.0.115).",
  },
  {
    name: "@ai-sdk/google",
    version: "4.0.8",
    upgradeTo: null,
    note: "No active CVEs reported against 4.0.8 (latest available is 4.0.118).",
  },
];

export function SecurityWatchShowcase() {
  // DOM refs for pixel-accurate cursor targeting & container scrolling
  const containerRef = React.useRef<HTMLDivElement>(null);
  const viewportScrollRef = React.useRef<HTMLDivElement>(null);
  const overviewMarqueeRef = React.useRef<HTMLDivElement>(null);
  const repoWatchlistRef = React.useRef<HTMLDivElement>(null);
  const firstRepoSeeVulnRef = React.useRef<HTMLButtonElement>(null);
  const detailAdvisoriesRef = React.useRef<HTMLDivElement>(null);
  const detailInventoryRef = React.useRef<HTMLDivElement>(null);
  const nextOpenFixPrBtnRef = React.useRef<HTMLButtonElement>(null);
  const katexRowRef = React.useRef<HTMLDivElement>(null);
  const applyAllPrBtnRef = React.useRef<HTMLButtonElement>(null);
  const backBtnRef = React.useRef<HTMLButtonElement>(null);

  // Page & UI Animation States
  const [pageView, setPageView] = React.useState<"overview" | "detail">(
    "overview",
  );
  const [hoveredRepoId, setHoveredRepoId] = React.useState<string | null>(null);
  const [fixPrCreated, setFixPrCreated] = React.useState(false);
  const [allFixesApplied, setAllFixesApplied] = React.useState(false);
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);

  // Calibrated Virtual Cursor State
  const [cursorPos, setCursorPos] = React.useState<{ x: number; y: number }>({
    x: 50,
    y: 42,
  });
  const [isClicking, setIsClicking] = React.useState(false);
  const [cursorLabel, setCursorLabel] = React.useState<string | undefined>(
    undefined,
  );

  // Compute exact percentage coordinates of any DOM element inside containerRef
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

  // ───────────────────────────────────────────────────────────────────────────
  // MASTER FIXED AUTONOMOUS LOOP (Zero User Pause, Exact DOM Calibration)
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

    const smoothScrollTo = (targetTop: number, durationMs = 950) =>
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
        const startTime = performance.now();

        const step = (now: number) => {
          if (cancelled) {
            resolve();
            return;
          }
          const t = Math.min(1, (now - startTime) / durationMs);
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

    // Scroll so a target element lands cleanly inside the scroll viewport
    const scrollElementIntoView = async (
      el: HTMLElement | null | undefined,
      topPadding = 52,
      durationMs = 950,
    ) => {
      const vp = viewportScrollRef.current;
      if (!vp || !el || cancelled) return;
      const vpRect = vp.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const targetTop = vp.scrollTop + (elRect.top - vpRect.top) - topPadding;
      await smoothScrollTo(targetTop, durationMs);
    };

    const runLoop = async () => {
      while (!cancelled) {
        // ── PHASE 1: OVERVIEW PAGE (Security Watch Hub) ──
        setPageView("overview");
        setHoveredRepoId(null);
        setFixPrCreated(false);
        setAllFixesApplied(false);
        setToastMsg(null);
        setCursorLabel(undefined);
        if (viewportScrollRef.current) {
          viewportScrollRef.current.scrollTop = 0;
        }
        await sleep(850);
        if (cancelled) break;

        // Inspect live news marquee
        moveCursorToEl(
          overviewMarqueeRef.current,
          0.52,
          0.55,
          "Live OSV.dev Advisory Stream",
        );
        await sleep(1100);
        if (cancelled) break;

        // Smoothly scroll down to reveal Repositories Watchlist
        await scrollElementIntoView(repoWatchlistRef.current, 28, 950);
        if (cancelled) break;
        await sleep(300);
        if (cancelled) break;

        // Move cursor directly onto first repo's "See Vulnerabilities ->" button
        moveCursorToEl(
          firstRepoSeeVulnRef.current,
          0.5,
          0.5,
          "Inspecting 3 Critical CVEs",
        );
        setHoveredRepoId("veridian-core-web");
        await sleep(850);
        if (cancelled) break;

        // Click "See Vulnerabilities ->"
        await triggerClick();
        if (cancelled) break;
        setHoveredRepoId(null);
        setCursorLabel(undefined);
        setPageView("detail");

        // Wait for AnimatePresence page swap & layout mount
        await sleep(480);
        if (cancelled) break;
        if (viewportScrollRef.current) {
          viewportScrollRef.current.scrollTop = 0;
        }

        // ── PHASE 2: REPOSITORY DETAIL PAGE ──
        moveCursorToEl(
          viewportScrollRef.current,
          0.45,
          0.34,
          "0 Source Edits Required",
        );
        await sleep(1050);
        if (cancelled) break;

        // Smoothly scroll down to Security Advisories & Release Notes (16)
        await scrollElementIntoView(detailAdvisoriesRef.current, 20, 950);
        if (cancelled) break;
        moveCursorToEl(
          detailAdvisoriesRef.current,
          0.48,
          0.42,
          "16 Matched GitHub Advisories",
        );
        await sleep(1250);
        if (cancelled) break;

        // Smoothly scroll down to Package Security & Code Impact Inventory (57)
        await scrollElementIntoView(detailInventoryRef.current, 18, 950);
        if (cancelled) break;
        moveCursorToEl(
          detailInventoryRef.current,
          0.35,
          0.48,
          "AST Verified: Compatible Usage",
        );
        await sleep(1150);
        if (cancelled) break;

        // Move cursor directly onto "Open Fix PR" on expanded `next` row & click
        moveCursorToEl(
          nextOpenFixPrBtnRef.current,
          0.5,
          0.5,
          "Creating Package Fix PR",
        );
        await sleep(750);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;
        setFixPrCreated(true);
        setToastMsg(
          "Opened GitHub PR #147 updating package.json (next → 16.4.1).",
        );
        await sleep(1150);
        if (cancelled) break;

        // Scroll slightly lower to show katex & clean inventory packages
        await scrollElementIntoView(katexRowRef.current, 50, 900);
        if (cancelled) break;
        moveCursorToEl(
          katexRowRef.current,
          0.35,
          0.4,
          "54 Clean & Compatible Packages",
        );
        await sleep(1100);
        if (cancelled) break;
        setToastMsg(null);

        // Scroll smoothly back to top of Detail page
        await smoothScrollTo(0, 950);
        if (cancelled) break;
        await sleep(250);
        if (cancelled) break;

        // Move cursor directly onto "Apply All Safe Fixes & Open PR" & click
        moveCursorToEl(
          applyAllPrBtnRef.current,
          0.5,
          0.5,
          "Applying All Safe Upgrades",
        );
        await sleep(750);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;
        setAllFixesApplied(true);
        setToastMsg("Opened GitHub PR #148 applying 4 verified safe upgrades.");
        await sleep(1300);
        if (cancelled) break;

        // Move cursor directly onto "<- Back to Security Watch" & click to loop
        moveCursorToEl(
          backBtnRef.current,
          0.5,
          0.5,
          "Returning to Security Watch",
        );
        await sleep(750);
        if (cancelled) break;

        await triggerClick();
        if (cancelled) break;
        setToastMsg(null);
        await sleep(300);
      }
    };

    runLoop();

    return () => {
      cancelled = true;
      rafIds.forEach(cancelAnimationFrame);
    };
  }, [moveCursorToEl]);

  const renderNewsBanner = (type: NewsCardItem["bannerType"]) => {
    switch (type) {
      case "apache":
        return (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2B102F] via-[#17091C] to-[#0D0611]">
            <div className="rounded border border-white/10 bg-white/5 px-3 py-1 font-serif text-sm font-bold tracking-widest text-white shadow-inner">
              <span className="text-[#FF2A5F]">/</span>APACHE
            </div>
          </div>
        );
      case "windows":
        return (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0B2948] via-[#09192C] to-[#080B12]">
            <div className="grid grid-cols-2 gap-1 p-2 rounded-lg bg-sky-500/10 border border-sky-400/30">
              <div className="h-3 w-3 bg-sky-400/90" />
              <div className="h-3 w-3 bg-sky-400/70" />
              <div className="h-3 w-3 bg-sky-400/70" />
              <div className="h-3 w-3 bg-sky-400/50" />
            </div>
          </div>
        );
      case "matrix":
        return (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1A1A26] via-[#0F0F17] to-[#09060C] font-mono text-[9px] text-emerald-400/50 leading-tight overflow-hidden px-3">
            <div>
              01001101 01010011 01010010 01000011
              <br />
              <span className="text-[#FF2A5F] font-bold">
                CVE-2026-PATCH-DROP
              </span>
              <br />
              01110011 01100101 01100011 01110101
            </div>
          </div>
        );
      case "outlook":
        return (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#122438] via-[#1C1228] to-[#0B0710]">
            <div className="flex h-9 w-14 items-center justify-center rounded-lg border border-sky-400/40 bg-sky-500/20 font-mono text-xs font-bold text-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.25)]">
              SSR
            </div>
          </div>
        );
      case "shield":
        return (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2C1222] via-[#150A18] to-[#09050D]">
            <ShieldAlert className="h-7 w-7 text-[#FF2A5F]/80" />
          </div>
        );
      case "php":
      default:
        return (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1E1432] via-[#110B1D] to-[#09050D]">
            <div className="rounded-full border border-purple-400/40 bg-purple-500/20 px-3 py-1 font-mono text-xs font-bold text-purple-300">
              OAUTH
            </div>
          </div>
        );
    }
  };

  const renderNewsMarquee = (
    headingTitle: string,
    sectionRef?: React.RefObject<HTMLDivElement | null>,
  ) => (
    <div ref={sectionRef} className="space-y-2.5">
      <div className="flex items-center justify-between px-0.5 gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Newspaper className="h-3.5 w-3.5 text-[#FF2A5F]" />
          <span>{headingTitle}</span>
        </div>
        <span className="font-mono text-[10px] text-zinc-500 shrink-0">
          Auto-scrolling • Hover card to pause
        </span>
      </div>

      {/* Continuous Right-to-Left Auto-Scrolling Track (Exact SecurityNewsMarquee) */}
      <div className="relative overflow-hidden py-1">
        <motion.div
          animate={{ x: ["0%", "-50%"] }}
          transition={{
            x: {
              repeat: Infinity,
              repeatType: "loop",
              duration: 28,
              ease: "linear",
            },
          }}
          className="flex w-max gap-3.5"
        >
          {[...NEWS_FEED, ...NEWS_FEED].map((item, idx) => (
            <div
              key={`${item.id}-${idx}`}
              className="w-[245px] shrink-0 rounded-xl border border-[#28192D] bg-[#0E0812]/95 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-[1.9/1] w-full border-b border-[#28192D]">
                  {renderNewsBanner(item.bannerType)}
                  <span className="absolute left-2.5 top-2.5 rounded-md border border-white/10 bg-black/75 px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-100 backdrop-blur-md">
                    {item.pkg}
                  </span>
                </div>

                <div className="p-3 space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
                    <span className="truncate">{item.source}</span>
                    <span className="shrink-0">{item.timeAgo}</span>
                  </div>
                  <div className="line-clamp-2 text-xs font-bold text-white leading-snug">
                    {item.title}
                  </div>
                  <p className="line-clamp-2 text-[11px] text-zinc-400 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-white/5 px-3 py-2 font-mono text-[10px]">
                <span className="font-semibold text-emerald-400">
                  Safe: {item.safeVersion}
                </span>
                <span className="inline-flex items-center gap-0.5 text-zinc-300">
                  <span>Read article</span>
                  <ChevronRight className="h-3 w-3" />
                </span>
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="relative mx-auto w-full rounded-2xl border border-[#26142A] bg-[#09050C] shadow-[0_30px_100px_rgba(0,0,0,0.95)] overflow-hidden text-left font-sans select-none flex flex-col h-[580px] pointer-events-none"
    >
      {/* Ambient Top Crimson Aura */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-[320px] w-[680px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/[0.07] blur-[120px]" />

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

      {/* Floating Toast Confirmation (Exact FloatingToast feedback) */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            className="absolute bottom-4 right-4 z-40 max-w-sm rounded-xl border border-emerald-500/35 bg-[#0F1714]/95 backdrop-blur-xl px-3.5 py-2.5 shadow-2xl flex items-center gap-2 text-xs font-mono text-emerald-300"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            <span className="leading-snug">{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scrollable Pure Main Content Viewport */}
      <div
        ref={viewportScrollRef}
        className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 scrollbar-thin bg-[#09050C]"
      >
        <AnimatePresence mode="wait">
          {pageView === "overview" ? (
            /* ═══════════════════════════════════════════════════════════════ */
            /* PAGE 1: SECURITY WATCH HUB (Exact SecurityWatchHub.tsx)         */
            /* ═══════════════════════════════════════════════════════════════ */
            <motion.div
              key="overview-page"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* Top Hero Banner Card */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-[#241329] bg-[#110915]/90 p-5 shadow-xl">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    <ShieldAlert className="h-3.5 w-3.5 text-[#FF2A5F]" />
                    <span>
                      SECURITY WATCH &amp; PACKAGE COMPATIBILITY SERVICE
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                    Vulnerability &amp; Advisory Watchlist
                  </h2>
                  <p className="max-w-xl text-xs text-zinc-400 leading-relaxed">
                    Repositories ranked by live OSV.dev advisory exposure, safe
                    Upgrade or Downgrade paths, and AST checks verifying whether
                    your source code needs changes or can stay untouched.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] px-3.5 py-2 text-[11px] font-mono font-semibold text-white shadow-[0_0_20px_rgba(255,42,95,0.4)]">
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Scan All Repositories</span>
                  </div>
                  <div className="rounded-xl border border-[#2A1730] bg-[#160C1C] px-3 py-2 text-[11px] font-mono text-zinc-300">
                    Dashboard
                  </div>
                </div>
              </div>

              {/* 4 Global Metric Cards Row (Exact Icons & Labels) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#241329] bg-[#110915]/85 p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="truncate">Total Vulnerable Packages</span>
                    <ShieldAlert className="h-3.5 w-3.5 text-[#FF2A5F] shrink-0" />
                  </div>
                  <div className="text-xl font-black font-mono text-white">
                    9
                  </div>
                  <div className="font-mono text-[10px]">
                    <span className="text-rose-400">5 Critical</span>
                    <span className="text-zinc-600"> • </span>
                    <span className="text-amber-400">3 High</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#241329] bg-[#110915]/85 p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="truncate">Version Actions Needed</span>
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-xl font-black font-mono text-white">
                    10
                  </div>
                  <div className="font-mono text-[10px] flex items-center gap-1.5">
                    <span className="text-emerald-400 inline-flex items-center gap-0.5">
                      <TrendingUp className="h-2.5 w-2.5" /> 10 Upgrade
                    </span>
                    <span className="text-amber-400 inline-flex items-center gap-0.5">
                      <TrendingDown className="h-2.5 w-2.5" /> 0 Downgrade
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[#241329] bg-[#110915]/85 p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="truncate">Code Compatibility Verdict</span>
                    <Code2 className="h-3.5 w-3.5 text-[#FF2A5F] shrink-0" />
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black font-mono text-white">
                      0
                    </span>
                    <span className="text-[10px] text-zinc-400">
                      Require Edits
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-sky-400 truncate">
                    10 Safe to Leave Code As-Is
                  </div>
                </div>

                <div className="rounded-xl border border-[#241329] bg-[#110915]/85 p-3.5 space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="truncate">Repository Coverage</span>
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-xl font-black font-mono text-white">
                    4/4
                  </div>
                  <div className="font-mono text-[10px] text-zinc-400">
                    Audited repositories
                  </div>
                </div>
              </div>

              {/* Live Security & Dependency News Feed Marquee */}
              {renderNewsMarquee(
                "Live Security & Dependency News Feed (10)",
                overviewMarqueeRef,
              )}

              {/* Repositories Ranked Watchlist Container */}
              <div
                ref={repoWatchlistRef}
                className="rounded-2xl border border-[#241329] bg-[#110915]/85 overflow-hidden shadow-lg"
              >
                {/* Filter Tabs & Search Header */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#1F1124] p-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: "ALL", label: "All Repos", active: true },
                      { id: "VULN", label: "Vulnerable", active: false },
                      {
                        id: "CODE",
                        label: "Needs Code Update",
                        active: false,
                      },
                      {
                        id: "CLEAN",
                        label: "Clean / Unscanned",
                        active: false,
                      },
                    ].map((tab) => (
                      <div
                        key={tab.id}
                        className={cn(
                          "rounded-lg px-2.5 py-1 text-[10.5px] font-mono border",
                          tab.active
                            ? "border-[#FF2A5F] bg-[#FF2A5F]/15 text-white font-semibold"
                            : "border-[#26152B] bg-[#150B1A] text-zinc-400",
                        )}
                      >
                        {tab.label}
                      </div>
                    ))}
                  </div>

                  <div className="relative w-44">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                    <div className="h-8 w-full rounded-lg border border-[#26152B] bg-[#0B060E] pl-8 pr-3 text-[11px] text-zinc-500 flex items-center">
                      Filter repositories...
                    </div>
                  </div>
                </div>

                {/* 4 Repository Rows */}
                <div className="divide-y divide-[#1F1124]">
                  {REPOSITORIES.map((repo, index) => {
                    const isHovered = hoveredRepoId === repo.id;
                    return (
                      <div
                        key={repo.id}
                        className={cn(
                          "flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 transition-colors",
                          isHovered ? "bg-[#190D20]/80" : "bg-transparent",
                        )}
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <GitBranch className="h-3.5 w-3.5 text-[#FF2A5F] shrink-0" />
                            <span className="font-mono text-xs sm:text-sm font-bold text-white truncate">
                              {repo.name}
                            </span>
                            <span className="rounded border border-[#29172E] bg-[#170C1D] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                              {repo.manifest}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FF6B8E]">
                              <AlertTriangle className="h-3 w-3" />
                              <span>
                                Risk Score {repo.riskScore}/100 •{" "}
                                {repo.vulnerableCount} Vulnerable
                              </span>
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-zinc-400">
                            <span>Packages: {repo.packagesCount}</span>
                            <span>•</span>
                            <span className="text-emerald-400">
                              {repo.upgrades} Upgrade(s)
                            </span>
                            <span>•</span>
                            <span className="text-amber-400">
                              {repo.downgrades} Downgrade(s)
                            </span>
                            <span>•</span>
                            <span className="text-sky-400">
                              {repo.leaveAsIs} Leave Code As-Is
                            </span>
                            <span>•</span>
                            <span className="text-zinc-500">
                              Checked: {repo.checkedAgo}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A1730] bg-[#160C1C] px-2.5 py-1.5 text-[11px] font-mono text-zinc-300">
                            <RefreshCw className="h-3 w-3" />
                            <span>Scan Now</span>
                          </div>

                          <button
                            ref={index === 0 ? firstRepoSeeVulnRef : undefined}
                            type="button"
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-mono font-semibold transition-all border",
                              isHovered
                                ? "border-[#FF2A5F] bg-[#FF2A5F] text-white shadow-[0_0_20px_rgba(255,42,95,0.55)] scale-[1.02]"
                                : "border-[#FF2A5F]/45 bg-[#FF2A5F]/15 text-[#FF6B8E]",
                            )}
                          >
                            <span>See Vulnerabilities</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          ) : (
            /* ═══════════════════════════════════════════════════════════════ */
            /* PAGE 2: REPOSITORY DETAIL (Exact RepoVulnerabilityDetail.tsx)   */
            /* ═══════════════════════════════════════════════════════════════ */
            <motion.div
              key="detail-page"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              {/* Sub-Page Header Breadcrumb & Action Bar */}
              <div className="rounded-2xl border border-[#241329] bg-[#110915]/90 p-5 shadow-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    ref={backBtnRef}
                    type="button"
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Security Watch</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A1730] bg-[#160C1C] px-3 py-1.5 text-[11px] font-mono font-semibold text-zinc-200">
                      <RefreshCw className="h-3 w-3" />
                      <span>Re-Scan Packages</span>
                    </div>

                    <button
                      ref={applyAllPrBtnRef}
                      type="button"
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-[11px] font-mono font-semibold transition-all",
                        allFixesApplied
                          ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                          : "border-[#FF2A5F] bg-[#FF2A5F] text-white shadow-[0_0_20px_rgba(255,42,95,0.45)]",
                      )}
                    >
                      {allFixesApplied ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Safe Remediation PR #148 Opened ✓</span>
                        </>
                      ) : (
                        <>
                          <GitPullRequest className="h-3.5 w-3.5" />
                          <span>Apply All Safe Fixes &amp; Open PR</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <GitBranch className="h-4 w-4 text-[#FF2A5F]" />
                      <h2 className="text-lg sm:text-xl font-extrabold font-mono text-white">
                        veridian-labs/veridian-core-web
                      </h2>
                      <span className="rounded border border-[#29172E] bg-[#170C1D] px-2 py-0.5 font-mono text-[10.5px] text-zinc-400">
                        package.json
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-zinc-500">
                      Last checked: 2 days ago • Branch: main
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 px-4 py-2 text-center self-start sm:self-auto">
                    <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#FF6B8E]">
                      RISK SCORE
                    </div>
                    <div className="text-lg font-black font-mono text-[#FF6B8E]">
                      80/100
                    </div>
                  </div>
                </div>
              </div>

              {/* 4 Repo Detail Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#241329] bg-[#110915]/85 p-3.5">
                  <div className="text-[10.5px] font-mono text-zinc-400">
                    Packages Audited
                  </div>
                  <div className="mt-1 text-xl font-black font-mono text-white">
                    57
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    NPM
                  </div>
                </div>

                <div className="rounded-xl border border-[#241329] bg-[#110915]/85 p-3.5">
                  <div className="text-[10.5px] font-mono text-zinc-400">
                    Vulnerable Packages
                  </div>
                  <div className="mt-1 text-xl font-black font-mono text-[#FF6B8E]">
                    3
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400 mt-0.5">
                    2 Crit • 0 High
                  </div>
                </div>

                <div className="rounded-xl border border-[#241329] bg-[#110915]/85 p-3.5">
                  <div className="text-[10.5px] font-mono text-zinc-400">
                    Version Strategy
                  </div>
                  <div className="mt-1 text-sm font-black font-mono">
                    <span className="text-emerald-400">4 Upgrade</span>
                    <span className="text-zinc-500"> / </span>
                    <span className="text-amber-400">0 Downgrade</span>
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    Lowest safe patched release
                  </div>
                </div>

                <div className="rounded-xl border border-[#241329] bg-[#110915]/85 p-3.5">
                  <div className="text-[10.5px] font-mono text-zinc-400">
                    Source Code Impact
                  </div>
                  <div className="mt-1 text-sm font-black font-mono">
                    <span className="text-[#FF6B8E]">0 Need Edits</span>
                    <span className="text-zinc-500"> • </span>
                    <span className="text-sky-400">4 As-Is</span>
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                    Verified via AST scanning
                  </div>
                </div>
              </div>

              {/* Live Security & Ecosystem News Marquee */}
              {renderNewsMarquee("Live Security & Ecosystem News (10)")}

              {/* Security Advisories & Release Notes (16) — 6 Card Grid */}
              <div ref={detailAdvisoriesRef} className="space-y-2.5 pt-1">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#FF2A5F]" />
                  <span>Security Advisories &amp; Release Notes (16)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {ADVISORIES_GRID.map((adv) => (
                    <div
                      key={adv.code}
                      className="rounded-xl border border-[#28192D] bg-[#0E0812]/90 p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                          <span className="rounded bg-[#FF2A5F]/15 border border-[#FF2A5F]/35 px-1.5 py-0.5 font-bold text-[#FF6B8E]">
                            CRITICAL
                          </span>
                          <span className="text-zinc-500 truncate">
                            GitHub Security Advisory
                          </span>
                        </div>
                        <div className="font-mono text-[11px] font-bold text-white">
                          {adv.code}
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-3">
                          {adv.desc}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-white/5 flex items-center justify-between font-mono text-[10px]">
                        <span className="text-emerald-400 font-semibold">
                          UPGRADE: {adv.upgrade}
                        </span>
                        <span className="inline-flex items-center gap-1 text-zinc-300">
                          <span>Read Advisory</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Package Security & Code Impact Inventory (57) */}
              <div
                ref={detailInventoryRef}
                className="rounded-2xl border border-[#241329] bg-[#110915]/85 overflow-hidden shadow-lg"
              >
                <div className="p-4 border-b border-[#1F1124] flex flex-wrap items-center justify-between gap-2.5">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-white">
                      Package Security &amp; Code Impact Inventory (57)
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Click any package row to inspect CVE details, affected
                      files, and whether code needs updates
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: "All", active: true },
                      { label: "Action Needed", active: false },
                      { label: "Upgrade", active: false },
                      { label: "Downgrade", active: false },
                      { label: "Code Update Required", active: false },
                      { label: "Clean", active: false },
                    ].map((pill) => (
                      <div
                        key={pill.label}
                        className={cn(
                          "rounded-lg px-2 py-0.5 text-[10px] font-mono border",
                          pill.active
                            ? "border-[#FF2A5F] bg-[#FF2A5F]/15 text-white font-semibold"
                            : "border-[#26152B] bg-[#150B1A] text-zinc-400",
                        )}
                      >
                        {pill.label}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Package Rows */}
                <div className="divide-y divide-[#1F1124]">
                  {/* 1. Expanded Package Row: next */}
                  <div>
                    <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <ChevronDown className="h-4 w-4 text-zinc-400 mt-0.5 shrink-0" />
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs sm:text-sm font-bold text-white">
                              next
                            </span>
                            <span className="rounded border border-[#29172E] bg-[#170C1D] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                              installed 16.2.10
                            </span>
                            <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                              <TrendingUp className="h-3 w-3" />
                              UPGRADE → 16.4.1
                            </span>
                            <span className="inline-flex items-center gap-1 rounded border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FF6B8E]">
                              <AlertTriangle className="h-3 w-3" />
                              20 CVE (CRITICAL)
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400">
                            Upgrade to 16.4.1 (lowest same-major patched release
                            resolving 20 advisory/advisories).
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pl-6 sm:pl-0 shrink-0">
                        <span className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-sky-300">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Leave Code As-Is</span>
                        </span>

                        <button
                          ref={nextOpenFixPrBtnRef}
                          type="button"
                          className={cn(
                            "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[10.5px] font-semibold transition-all",
                            fixPrCreated
                              ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                              : "border-[#2E1A36] bg-[#180D1E] text-white",
                          )}
                        >
                          {fixPrCreated ? (
                            <>
                              <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                              <span>Fix PR #147 Opened</span>
                            </>
                          ) : (
                            <>
                              <GitPullRequest className="h-3 w-3 text-[#FF2A5F]" />
                              <span>Open Fix PR</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* CODE COMPATIBILITY ANALYSIS Box */}
                    <div className="px-4 pb-4 pl-10">
                      <div className="rounded-xl border border-[#28192D] bg-[#0C0710] p-3.5 space-y-2.5">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                          CODE COMPATIBILITY ANALYSIS
                        </div>
                        <p className="text-[11.5px] text-zinc-200 leading-relaxed">
                          Upgrading Next.js from 16.2.10 to 16.4.1 is a minor
                          version bump addressing security vulnerabilities
                          without introducing breaking changes to the NextConfig
                          types or configuration options used in this project.
                        </p>

                        {/* Affected Files */}
                        <div className="space-y-2 pt-1">
                          <div className="rounded-lg border border-white/10 bg-black/40 p-2.5 space-y-1 font-mono text-[10.5px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-zinc-200 font-semibold">
                                <FileCode className="h-3.5 w-3.5 text-[#FF2A5F]" />
                                app/api/auth/[...nextauth]/route.ts:1
                              </span>
                              <span className="text-sky-400">
                                Compatible Usage
                              </span>
                            </div>
                            <div className="text-zinc-400">
                              Imports or calls &quot;next&quot; cleanly.
                            </div>
                            <pre className="rounded bg-white/5 px-2.5 py-1.5 text-zinc-300 overflow-x-auto">
                              import NextAuth from &quot;next-auth&quot;
                            </pre>
                          </div>

                          <div className="rounded-lg border border-white/10 bg-black/40 p-2.5 space-y-1 font-mono text-[10.5px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-zinc-200 font-semibold">
                                <FileCode className="h-3.5 w-3.5 text-[#FF2A5F]" />
                                next.config.ts:1
                              </span>
                              <span className="text-sky-400">
                                Compatible Usage
                              </span>
                            </div>
                            <div className="text-zinc-400">
                              Imports or calls &quot;next&quot; cleanly.
                            </div>
                            <pre className="rounded bg-white/5 px-2.5 py-1.5 text-zinc-300 overflow-x-auto">
                              import type {"{"} NextConfig {"}"} from
                              &quot;next&quot;;
                            </pre>
                          </div>
                        </div>

                        {/* Matched Advisories */}
                        <div className="pt-1.5 space-y-1.5">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                            MATCHED ADVISORIES
                          </div>
                          {MATCHED_ADVISORIES_LIST.map((v) => (
                            <div
                              key={v.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-1.5 font-mono text-[10.5px]"
                            >
                              <div className="min-w-0 truncate">
                                <span className="font-bold text-[#FF6B8E]">
                                  {v.id}
                                </span>
                                <span className="text-zinc-400 ml-2 font-sans">
                                  {v.title}
                                </span>
                              </div>
                              <span className="text-sky-400 inline-flex items-center gap-1 shrink-0">
                                Details <ExternalLink className="h-2.5 w-2.5" />
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 2. Expanded Low-Severity Row: katex (Matches Screenshot 14) */}
                  <div ref={katexRowRef}>
                    <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <ChevronDown className="h-4 w-4 text-zinc-400 mt-0.5 shrink-0" />
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs sm:text-sm font-bold text-white">
                              katex
                            </span>
                            <span className="rounded border border-[#29172E] bg-[#170C1D] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                              installed 0.17.0
                            </span>
                            <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                              <TrendingUp className="h-3 w-3" />
                              UPGRADE → 0.18.2
                            </span>
                            <span className="inline-flex items-center gap-1 rounded border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FF6B8E]">
                              <AlertTriangle className="h-3 w-3" />1 CVE (LOW)
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400">
                            Upgrade to 0.18.2 (lowest same-major patched release
                            resolving 1 advisory/advisories).
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pl-6 sm:pl-0 shrink-0">
                        <span className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-sky-300">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Leave Code As-Is</span>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#2E1A36] bg-[#180D1E] px-2.5 py-1 font-mono text-[10.5px] font-semibold text-white">
                          <GitPullRequest className="h-3 w-3 text-[#FF2A5F]" />
                          <span>Open Fix PR</span>
                        </span>
                      </div>
                    </div>

                    <div className="px-4 pb-3.5 pl-10">
                      <div className="rounded-xl border border-[#28192D] bg-[#0C0710] p-3 space-y-2">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                          CODE COMPATIBILITY ANALYSIS
                        </div>
                        <p className="text-[11px] text-zinc-300">
                          No direct source-file imports of &quot;katex&quot;
                          found in inspected files. Safe to upgrade manifest
                          cleanly to 0.18.2 and leave application code as-is.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* 3. Collapsed Clean Package Rows */}
                  {CLEAN_PACKAGE_ROWS.map((pkg) => (
                    <div
                      key={pkg.name}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <ChevronRight className="h-4 w-4 text-zinc-500 mt-0.5 shrink-0" />
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-white">
                              {pkg.name}
                            </span>
                            <span className="rounded border border-[#29172E] bg-[#170C1D] px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                              installed {pkg.version}
                            </span>
                            {pkg.upgradeTo && (
                              <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                                <TrendingUp className="h-3 w-3" />
                                UPGRADE → {pkg.upgradeTo}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" />
                              Clean
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-500 truncate">
                            {pkg.note}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pl-6 sm:pl-0 shrink-0">
                        <span className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-sky-300">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Leave Code As-Is</span>
                        </span>
                        {pkg.upgradeTo && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-[#2E1A36] bg-[#180D1E] px-2.5 py-1 font-mono text-[10.5px] font-semibold text-white">
                            <GitPullRequest className="h-3 w-3 text-[#FF2A5F]" />
                            <span>Open Fix PR</span>
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
