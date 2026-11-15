"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldAlert,
  RefreshCw,
  ArrowUpDown,
  Code2,
  CheckCircle2,
  Newspaper,
  Search,
  FolderGit2,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  GitPullRequest,
  ChevronDown,
  AlertTriangle,
  FileCode,
  Sparkles,
} from "lucide-react";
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
      "Critical Apache HTTP/2 Flaw Could Let Unauthenticated Attackers Execute Code...",
    summary:
      "Apache HTTP Server 2.4.71 fixes a critical HTTP/2 flaw that could allow unauthenticated remote co...",
    safeVersion: "16.4.1",
  },
  {
    id: "n2",
    pkg: "next",
    bannerType: "windows",
    source: "Forbes",
    timeAgo: "1 day ago",
    title:
      "Microsoft Confirms Active Exploitation Of New Edge Gateway Zero-Day",
    summary:
      "Security Response Center has confirmed that attackers were actively exploiting...",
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
      "Upstream maintainers rolled out a four-digit patch drop today, releasing updates to fix almost 1,100 security...",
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
      "October's 2026 Patch Tuesday updates fix over 1,000 vulnerabilities, including an exploited...",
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
      "Two critical RCE & auth bypass flaws (CVE-2026-10998 and CVE-2026-10999), leaked before the patch, can...",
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
      "Advisory refers to two critical vulnerabilities in email Unicode normalization routines across edge...",
    safeVersion: "4.24.15",
  },
];

const REPOSITORIES = [
  {
    id: "hyper-gateway",
    name: "acme-cloud/hyper-gateway",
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
    id: "neural-crop-vision",
    name: "acme-cloud/neural-crop-vision",
    manifest: "package.json",
    riskScore: 55,
    vulnerableCount: 2,
    packagesCount: 31,
    upgrades: 2,
    downgrades: 0,
    leaveAsIs: 2,
    checkedAgo: "2 days ago",
  },
  {
    id: "aegis-edge-router",
    name: "acme-cloud/aegis-edge-router",
    manifest: "package.json",
    riskScore: 55,
    vulnerableCount: 2,
    packagesCount: 33,
    upgrades: 2,
    downgrades: 0,
    leaveAsIs: 2,
    checkedAgo: "2 days ago",
  },
  {
    id: "fintech-ledger-v4",
    name: "acme-cloud/fintech-ledger-v4",
    manifest: "package.json",
    riskScore: 55,
    vulnerableCount: 2,
    packagesCount: 33,
    upgrades: 2,
    downgrades: 0,
    leaveAsIs: 2,
    checkedAgo: "2 days ago",
  },
];

const ADVISORIES_GRID = [
  {
    code: "next: GHSA-3h52-269p-cp9r",
    desc: "Next.js Unauthenticated Remote Code Execution in Image Optimization API when SVG files are used",
    upgrade: "16.4.1",
  },
  {
    code: "next: GHSA-g77x-44xx-532m",
    desc: "Next.js Unauthenticated Remote Code Execution in Image Optimization API when AVIF files are used",
    upgrade: "16.4.1",
  },
  {
    code: "next: GHSA-xv57-4mr9-wg8v",
    desc: "Next.js Unauthenticated Remote Code Execution in 'use cache' functions returning typed arrays",
    upgrade: "16.4.1",
  },
  {
    code: "next: GHSA-qp2v-v5x8-396c",
    desc: "Next.js Unauthenticated Remote Code Execution on windows-hosted servers",
    upgrade: "16.4.1",
  },
  {
    code: "next: GHSA-w8w9-673v-7f32",
    desc: "Next.js Remote Code Execution in next/og ImageResponse",
    upgrade: "16.4.1",
  },
  {
    code: "next-auth: GHSA-7r2q-239f-68wh",
    desc: "Auth.js Email normalizer validates the address before Unicode normalization, allowing a homoglyph @-bypass",
    upgrade: "4.24.15",
  },
];

const MATCHED_ADVISORIES_LIST = [
  {
    id: "GHSA-3h52-269p-cp9r",
    title:
      "Next.js Unauthenticated Remote Code Execution in Image Optimization API when SVG files are used",
  },
  {
    id: "GHSA-g77x-44xx-532m",
    title:
      "Next.js Unauthenticated Remote Code Execution in Image Optimization API when AVIF files are used",
  },
  {
    id: "GHSA-38w3-xjec-c6vw",
    title:
      "Next.js has Information disclosure in dev server's Model Context Protocol endpoint",
  },
  {
    id: "GHSA-4823-2j99-m86x",
    title:
      "Next.js Cache confusion of response bodies for requests with bodies containing invalid UTF-8 byte sequences",
  },
  {
    id: "GHSA-4c36-8crg-82r3",
    title: "Next.js Unbounded Server Action payload in Edge runtime",
  },
];

export function SecurityWatchShowcase() {
  const [userInteracting, setUserInteracting] = React.useState(false);
  const userTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);
  const viewportScrollRef = React.useRef<HTMLDivElement | null>(null);

  // Page & UI States
  const [pageView, setPageView] = React.useState<"overview" | "detail">(
    "overview",
  );
  const [activeRepoFilter, setActiveRepoFilter] = React.useState("all");
  const [activePkgFilter, setActivePkgFilter] = React.useState("all");
  const [hoveredRepoBtn, setHoveredRepoBtn] = React.useState<string | null>(
    null,
  );
  const [isScanningAll, setIsScanningAll] = React.useState(false);
  const [fixPrCreated, setFixPrCreated] = React.useState(false);
  const [allFixesApplied, setAllFixesApplied] = React.useState(false);
  const [pauseMarquee, setPauseMarquee] = React.useState(false);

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
    setTimeout(() => setIsClicking(false), 260);
  };

  const scrollViewportTo = (top: number) => {
    if (viewportScrollRef.current) {
      viewportScrollRef.current.scrollTo({ top, behavior: "smooth" });
    }
  };

  // Autonomous Choreography (Matches Recording 2026-11-14 231323.mp4)
  React.useEffect(() => {
    if (userInteracting) return;

    const timers: NodeJS.Timeout[] = [];

    if (pageView === "overview") {
      setFixPrCreated(false);
      setAllFixesApplied(false);
      setHoveredRepoBtn(null);
      scrollViewportTo(0);

      // 1. Scroll slightly down so News Marquee + Repo Watchlist are centered (00:00 in video)
      timers.push(
        setTimeout(() => {
          scrollViewportTo(220);
          setCursorPos({ x: 54, y: 32 });
          setCursorLabel("Live OSV.dev Advisory Stream");
        }, 700),
      );

      // 2. Move cursor down to "See Vulnerabilities ->" on first repo row (00:03 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 86.5, y: 55.5 });
          setHoveredRepoBtn("hyper-gateway");
          setCursorLabel("Inspecting 3 Critical CVEs");
        }, 2300),
      );

      // 3. Click "See Vulnerabilities ->" to open the Repository Detail Sub-Page (00:10 in video)
      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setHoveredRepoBtn(null);
            setPageView("detail");
            setCursorLabel(undefined);
          });
        }, 3800),
      );
    } else if (pageView === "detail") {
      scrollViewportTo(0);

      // 1. Inspect the top summary cards & news feed on the detail page (00:11 - 00:13 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 34, y: 34 });
          setCursorLabel("0 Source Edits Required");
        }, 900),
      );

      // 2. Smooth scroll down to Security Advisories & Release Notes (16) (00:14 - 00:15 in video)
      timers.push(
        setTimeout(() => {
          scrollViewportTo(420);
          setCursorPos({ x: 42, y: 48 });
          setCursorLabel("16 Matched GitHub Advisories");
        }, 2300),
      );

      // 3. Smooth scroll further down into Package Security & Code Impact Inventory (57) (00:16 - 00:18 in video)
      timers.push(
        setTimeout(() => {
          scrollViewportTo(820);
          setCursorPos({ x: 32, y: 66 });
          setCursorLabel("AST Verified: Compatible Usage");
        }, 4100),
      );

      // 4. Move cursor to "Open Fix PR" on the expanded `next` package row & click it (00:19 in video)
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 88.5, y: 46.5 });
          setCursorLabel("Creating Package Fix PR");
        }, 5800),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setFixPrCreated(true);
          });
        }, 6700),
      );

      // 5. Scroll back to top of Detail page & click "Apply All Safe Fixes & Open PR" (00:21 in video)
      timers.push(
        setTimeout(() => {
          scrollViewportTo(0);
          setCursorPos({ x: 83.5, y: 8.5 });
          setCursorLabel("Applying All Safe Upgrades");
        }, 8200),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setAllFixesApplied(true);
          });
        }, 9300),
      );

      // 6. Move to "<- Back to Security Watch" to loop cleanly
      timers.push(
        setTimeout(() => {
          setCursorPos({ x: 11, y: 8.5 });
          setCursorLabel("Returning to Watchlist");
        }, 11200),
      );

      timers.push(
        setTimeout(() => {
          triggerClick(() => {
            setPageView("overview");
          });
        }, 12100),
      );
    }

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [pageView, userInteracting]);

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
              <div className="h-3.5 w-3.5 bg-sky-400/90" />
              <div className="h-3.5 w-3.5 bg-sky-400/70" />
              <div className="h-3.5 w-3.5 bg-sky-400/70" />
              <div className="h-3.5 w-3.5 bg-sky-400/50" />
            </div>
          </div>
        );
      case "matrix":
        return (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1A1A26] via-[#0F0F17] to-[#09060C] font-mono text-[9px] text-emerald-400/50 leading-none overflow-hidden px-3">
            <div>
              01001101 01010011 01010010 01000011
              <br />
              01000011 01010110 01000101 00101101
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
            <div className="flex h-10 w-14 items-center justify-center rounded-lg border border-sky-400/40 bg-sky-500/20 font-mono text-xs font-bold text-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.25)]">
              SSR
            </div>
          </div>
        );
      case "shield":
        return (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#2C1222] via-[#150A18] to-[#09050D]">
            <ShieldAlert className="h-8 w-8 text-[#FF2A5F]/80" />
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

  const renderNewsMarquee = (headingTitle: string) => (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Newspaper className="h-3.5 w-3.5 text-[#FF2A5F]" />
          <span>{headingTitle}</span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
          Auto-scrolling • Hover card to pause
        </span>
      </div>

      {/* Horizontal Right-to-Left Auto-Scrolling Container */}
      <div
        onMouseEnter={() => setPauseMarquee(true)}
        onMouseLeave={() => setPauseMarquee(false)}
        className="relative overflow-hidden py-1"
      >
        <motion.div
          animate={pauseMarquee ? { x: undefined } : { x: ["0%", "-50%"] }}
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
              className="w-[270px] shrink-0 rounded-2xl border border-[#241429] bg-[#110915] overflow-hidden flex flex-col justify-between hover:border-[#FF2A5F]/40 transition-colors cursor-pointer"
            >
              <div>
                {/* Top Visual Banner */}
                <div className="relative h-24 w-full border-b border-[#1E1022]">
                  {renderNewsBanner(item.bannerType)}
                  <span className="absolute left-2.5 top-2.5 rounded-md border border-white/15 bg-black/70 px-2 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-md">
                    {item.pkg}
                  </span>
                </div>

                {/* Card Body */}
                <div className="p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500">
                    <span>{item.source}</span>
                    <span>{item.timeAgo}</span>
                  </div>
                  <div className="line-clamp-2 text-xs font-bold text-white leading-snug">
                    {item.title}
                  </div>
                  <p className="line-clamp-2 text-[11px] text-zinc-400 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
              </div>

              {/* Card Footer */}
              <div className="flex items-center justify-between border-t border-[#1E1022] px-3.5 py-2 font-mono text-[10px]">
                <span className="font-semibold text-emerald-400">
                  Safe: {item.safeVersion}
                </span>
                <span className="flex items-center gap-1 text-zinc-300 hover:text-white">
                  <span>Read article</span>
                  <ExternalLink className="h-2.5 w-2.5" />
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
      onMouseMove={handleUserActivity}
      onClick={handleUserActivity}
      className="relative mx-auto w-full max-w-[1260px] rounded-2xl border border-[#26142A] bg-[#09050C] shadow-[0_30px_100px_rgba(0,0,0,0.95)] overflow-hidden text-left font-sans select-none"
    >
      {/* Ambient Top Glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-[320px] w-[680px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/[0.07] blur-[120px]" />

      {/* Autonomous Virtual Cursor */}
      <VirtualCursor
        x={cursorPos.x}
        y={cursorPos.y}
        isClicking={isClicking}
        visible={!userInteracting}
        label={cursorLabel}
      />

      {/* Scrollable Pure Main Content Viewport */}
      <div
        ref={viewportScrollRef}
        className="max-h-[680px] overflow-y-auto p-5 sm:p-7 space-y-5 scroll-smooth bg-[#09050C]"
      >
        <AnimatePresence mode="wait">
          {pageView === "overview" ? (
            /* =============================================================== */
            /* PAGE 1: SECURITY WATCH & PACKAGE COMPATIBILITY OVERVIEW         */
            /* =============================================================== */
            <motion.div
              key="overview-page"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              {/* Top Hero Banner Card */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 rounded-2xl border border-[#241329] bg-[#110915] p-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#FF2A5F]">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>SECURITY WATCH & PACKAGE COMPATIBILITY SERVICE</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                    Vulnerability & Advisory Watchlist
                  </h2>
                  <p className="max-w-2xl text-xs text-zinc-400 leading-relaxed">
                    Repositories ranked by live OSV.dev advisory exposure, safe
                    Upgrade or Downgrade paths, and AST checks verifying whether
                    your source code needs changes or can stay untouched.
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setIsScanningAll(true);
                      setTimeout(() => setIsScanningAll(false), 1200);
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-[#FF2A5F] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_rgba(255,42,95,0.4)] hover:bg-[#FF2A5F]/90 transition-all cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        isScanningAll ? "animate-spin" : ""
                      }`}
                    />
                    <span>Scan All Repositories</span>
                  </button>
                  <button
                    type="button"
                    className="rounded-full border border-[#2A1730] bg-[#160C1C] px-4 py-2 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
                  >
                    Dashboard
                  </button>
                </div>
              </div>

              {/* 4 Metric Cards Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-[#241329] bg-[#110915] p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Total Vulnerable Packages</span>
                    <ShieldAlert className="h-3.5 w-3.5 text-[#FF2A5F]" />
                  </div>
                  <div className="text-2xl font-bold text-white">9</div>
                  <div className="font-mono text-[11px]">
                    <span className="text-red-400">3 Critical</span>
                    <span className="text-zinc-600"> • </span>
                    <span className="text-amber-400">6 High</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#241329] bg-[#110915] p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Version Actions Needed</span>
                    <ArrowUpDown className="h-3.5 w-3.5 text-amber-400" />
                  </div>
                  <div className="text-2xl font-bold text-white">10</div>
                  <div className="font-mono text-[11px]">
                    <span className="text-emerald-400">↗ 10 Upgrades</span>
                    <span className="text-zinc-600"> • </span>
                    <span className="text-amber-400">↘ 0 Downgrades</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#241329] bg-[#110915] p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Code Compatibility Verdict</span>
                    <Code2 className="h-3.5 w-3.5 text-[#FF2A5F]" />
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold text-white">0</span>
                    <span className="text-xs text-zinc-400">Require Edits</span>
                  </div>
                  <div className="flex items-center gap-1 font-mono text-[11px] text-sky-400">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>10 Safe to Leave Code As-Is</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#241329] bg-[#110915] p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Repository Coverage</span>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  </div>
                  <div className="text-2xl font-bold text-white">4/4</div>
                  <div className="font-mono text-[11px] text-zinc-400">
                    Audited repositories
                  </div>
                </div>
              </div>

              {/* Live Security & Dependency News Feed (10) Marquee */}
              {renderNewsMarquee("Live Security & Dependency News Feed (10)")}

              {/* Repositories Watchlist Container */}
              <div className="rounded-2xl border border-[#241329] bg-[#110915] overflow-hidden">
                {/* Filter & Search Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#1F1124] p-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: "all", label: "All Repos" },
                      { id: "vuln", label: "Vulnerable" },
                      { id: "update", label: "Needs Code Update" },
                      { id: "clean", label: "Clean / Unscanned" },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveRepoFilter(tab.id)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition-all cursor-pointer ${
                          activeRepoFilter === tab.id
                            ? "border border-[#FF2A5F]/50 bg-[#FF2A5F]/15 text-white font-semibold"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-zinc-500" />
                    <input
                      type="text"
                      readOnly
                      placeholder="Filter repositories..."
                      className="w-full rounded-full border border-[#26152B] bg-[#0B060E] pl-8 pr-3 py-1 text-xs text-zinc-300 placeholder-zinc-500 outline-none"
                    />
                  </div>
                </div>

                {/* 4 Repository Rows */}
                <div className="divide-y divide-[#1F1124]">
                  {REPOSITORIES.map((repo) => {
                    const isBtnHighlighted = hoveredRepoBtn === repo.id;
                    return (
                      <div
                        key={repo.id}
                        className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 p-4 hover:bg-[#150B1A]/60 transition-colors"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <FolderGit2 className="h-4 w-4 text-zinc-400" />
                            <span className="text-sm font-bold text-white">
                              {repo.name}
                            </span>
                            <span className="rounded border border-[#29172E] bg-[#170C1D] px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                              {repo.manifest}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-red-500/35 bg-red-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-red-400">
                              <AlertTriangle className="h-3 w-3" />
                              <span>
                                Risk Score {repo.riskScore}/100 •{" "}
                                {repo.vulnerableCount} Vulnerable
                              </span>
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-400">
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

                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#2A1730] bg-[#160C1C] px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>Scan Now</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPageView("detail")}
                            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                              isBtnHighlighted
                                ? "bg-[#FF2A5F] text-white shadow-[0_0_24px_rgba(255,42,95,0.65)] scale-[1.03]"
                                : "border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] hover:bg-[#FF2A5F] hover:text-white"
                            }`}
                          >
                            <span>See Vulnerabilities</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          ) : (
            /* =============================================================== */
            /* PAGE 2: REPOSITORY VULNERABILITY DETAIL SUB-PAGE                */
            /* =============================================================== */
            <motion.div
              key="detail-page"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-5"
            >
              {/* Sub-Page Header Card */}
              <div className="rounded-2xl border border-[#241329] bg-[#110915] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setPageView("overview")}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Back to Security Watch</span>
                  </button>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#2A1730] bg-[#160C1C] px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Re-Scan Packages</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAllFixesApplied(true)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                        allFixesApplied
                          ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                          : "bg-[#FF2A5F] text-white shadow-[0_0_20px_rgba(255,42,95,0.45)] hover:bg-[#FF2A5F]/90"
                      }`}
                    >
                      {allFixesApplied ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Safe Remediation PR #148 Opened ✓</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Apply All Safe Fixes & Open PR</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <FolderGit2 className="h-5 w-5 text-[#FF2A5F]" />
                      <h2 className="text-xl sm:text-2xl font-bold text-white">
                        acme-cloud/hyper-gateway
                      </h2>
                      <span className="rounded border border-[#29172E] bg-[#170C1D] px-2 py-0.5 font-mono text-[11px] text-zinc-400">
                        package.json
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-xs text-zinc-500">
                      Last checked: 2 days ago &nbsp;•&nbsp; Branch: main
                    </div>
                  </div>

                  <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2 text-center self-start sm:self-auto">
                    <div className="font-mono text-[9px] font-bold uppercase tracking-widest text-red-300">
                      RISK SCORE
                    </div>
                    <div className="text-lg font-bold text-red-400">80/100</div>
                  </div>
                </div>
              </div>

              {/* 4 Repo Detail Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-2xl border border-[#241329] bg-[#110915] p-4 space-y-1">
                  <div className="text-xs text-zinc-400">Packages Audited</div>
                  <div className="text-2xl font-bold text-white">57</div>
                  <div className="font-mono text-[10px] text-zinc-500">NPM</div>
                </div>

                <div className="rounded-2xl border border-[#241329] bg-[#110915] p-4 space-y-1">
                  <div className="text-xs text-zinc-400">
                    Vulnerable Packages
                  </div>
                  <div className="text-2xl font-bold text-red-400">3</div>
                  <div className="font-mono text-[10px] text-zinc-400">
                    2 Crit • 0 High
                  </div>
                </div>

                <div className="rounded-2xl border border-[#241329] bg-[#110915] p-4 space-y-1">
                  <div className="text-xs text-zinc-400">Version Strategy</div>
                  <div className="text-base font-bold">
                    <span className="text-emerald-400">4 Upgrade</span>
                    <span className="text-zinc-500"> / </span>
                    <span className="text-amber-400">0 Downgrade</span>
                  </div>
                  <div className="font-mono text-[10px] text-zinc-500">
                    Lowest safe patched or clean rollback
                  </div>
                </div>

                <div className="rounded-2xl border border-[#241329] bg-[#110915] p-4 space-y-1">
                  <div className="text-xs text-zinc-400">
                    Source Code Impact
                  </div>
                  <div className="text-base font-bold">
                    <span className="text-[#FF2A5F]">0 Need Edits</span>
                    <span className="text-zinc-500"> • </span>
                    <span className="text-sky-400">4 As-Is</span>
                  </div>
                  <div className="font-mono text-[10px] text-zinc-500">
                    Verified via AST import scanning
                  </div>
                </div>
              </div>

              {/* Live Security & Ecosystem News (10) Marquee */}
              {renderNewsMarquee("Live Security & Ecosystem News (10)")}

              {/* Security Advisories & Release Notes (16) — 6 Cards Grid */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-2 text-xs font-bold text-white px-1">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#FF2A5F]" />
                  <span>Security Advisories & Release Notes (16)</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {ADVISORIES_GRID.map((adv) => (
                    <div
                      key={adv.code}
                      className="rounded-2xl border border-[#241329] bg-[#110915] p-4 flex flex-col justify-between space-y-3 hover:border-[#FF2A5F]/40 transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between font-mono text-[10px]">
                          <span className="rounded border border-red-500/40 bg-red-500/15 px-2 py-0.5 font-bold text-red-400">
                            CRITICAL
                          </span>
                          <span className="text-zinc-500">
                            GitHub Security Advisory
                          </span>
                        </div>
                        <div className="font-mono text-xs font-bold text-white">
                          {adv.code}
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          {adv.desc}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-[#1E1022] pt-2.5 font-mono text-[10px]">
                        <span className="font-bold text-emerald-400">
                          UPGRADE: {adv.upgrade}
                        </span>
                        <span className="flex items-center gap-1 text-zinc-300 hover:text-white cursor-pointer">
                          <span>Read Advisory</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Package Security & Code Impact Inventory (57) */}
              <div className="rounded-2xl border border-[#241329] bg-[#110915] overflow-hidden">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[#1F1124] p-4">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Package Security & Code Impact Inventory (57)
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Click any package row to inspect CVE details, affected
                      files, and whether code needs updates
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { id: "all", label: "All" },
                      { id: "action", label: "Action Needed" },
                      { id: "upgrade", label: "Upgrade" },
                      { id: "downgrade", label: "Downgrade" },
                      { id: "code", label: "Code Update Required" },
                      { id: "clean", label: "Clean" },
                    ].map((pill) => (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setActivePkgFilter(pill.id)}
                        className={`rounded-full px-3 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                          activePkgFilter === pill.id
                            ? "border border-[#FF2A5F]/50 bg-[#FF2A5F]/15 text-white font-semibold"
                            : "border border-[#26152B] bg-[#150B1A] text-zinc-400 hover:text-white"
                        }`}
                      >
                        {pill.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Expanded Package Item: next */}
                <div className="p-4 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <ChevronDown className="h-4 w-4 text-zinc-400" />
                        <span className="font-mono text-sm font-bold text-white">
                          next
                        </span>
                        <span className="font-mono text-xs text-zinc-400">
                          Installed: 16.1.6
                        </span>
                        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
                          ↗ UPGRADE → 16.4.1
                        </span>
                        <span className="rounded-full border border-red-500/35 bg-red-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-red-400">
                          ⚠ 20 CVE (CRITICAL)
                        </span>
                      </div>
                      <p className="pl-6 text-xs text-zinc-400">
                        Upgrade to 16.4.1 (lowest same-major patched release
                        resolving 20 advisory/advisories).
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 pl-6 lg:pl-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/10 px-3 py-1 font-mono text-[11px] font-medium text-sky-400">
                        <Code2 className="h-3.5 w-3.5" />
                        <span>Leave Code As-Is</span>
                      </span>

                      <button
                        type="button"
                        onClick={() => setFixPrCreated(true)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                          fixPrCreated
                            ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                            : "border border-[#2E1A36] bg-[#180D1E] text-white hover:border-[#FF2A5F]"
                        }`}
                      >
                        {fixPrCreated ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            <span>Fix PR #147 Opened</span>
                          </>
                        ) : (
                          <>
                            <GitPullRequest className="h-3.5 w-3.5 text-[#FF2A5F]" />
                            <span>Open Fix PR</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* CODE COMPATIBILITY ANALYSIS Box */}
                  <div className="rounded-xl border border-[#241429] bg-[#0C0710] p-4 space-y-3">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                      CODE COMPATIBILITY ANALYSIS
                    </div>
                    <p className="text-xs text-zinc-200 leading-relaxed">
                      Upgrading next from 16.1.6 to 16.4.1 is a minor version
                      bump addressing security vulnerabilities without
                      introducing breaking changes to the NextConfig types or
                      configuration options used in this project.
                    </p>

                    {/* Affected File 1 */}
                    <div className="rounded-xl border border-[#221327] bg-[#110915] p-3 space-y-1.5">
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="flex items-center gap-2 font-bold text-white">
                          <FileCode className="h-3.5 w-3.5 text-[#FF2A5F]" />
                          <span>app/api/auth/[...nextauth]/route.ts:1</span>
                        </span>
                        <span className="text-[11px] text-sky-400">
                          Compatible Usage
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Imports or calls &quot;next&quot; cleanly.
                      </div>
                      <div className="rounded-lg border border-[#1E1023] bg-[#08040B] px-3 py-2 font-mono text-[11px] text-zinc-300">
                        import NextAuth from &quot;next-auth&quot;
                      </div>
                    </div>

                    {/* Affected File 2 */}
                    <div className="rounded-xl border border-[#221327] bg-[#110915] p-3 space-y-1.5">
                      <div className="flex items-center justify-between font-mono text-xs">
                        <span className="flex items-center gap-2 font-bold text-white">
                          <FileCode className="h-3.5 w-3.5 text-[#FF2A5F]" />
                          <span>next.config.ts:1</span>
                        </span>
                        <span className="text-[11px] text-sky-400">
                          Compatible Usage
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Imports or calls &quot;next&quot; cleanly.
                      </div>
                      <div className="rounded-lg border border-[#1E1023] bg-[#08040B] px-3 py-2 font-mono text-[11px] text-zinc-300">
                        import type {"{"} NextConfig {"}"} from
                        &quot;next&quot;;
                      </div>
                    </div>

                    {/* MATCHED ADVISORIES List */}
                    <div className="pt-2 space-y-2">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                        MATCHED ADVISORIES
                      </div>
                      <div className="divide-y divide-[#1E1022] rounded-xl border border-[#221327] bg-[#110915]">
                        {MATCHED_ADVISORIES_LIST.map((adv) => (
                          <div
                            key={adv.id}
                            className="flex items-center justify-between gap-3 px-3.5 py-2.5 font-mono text-[11px]"
                          >
                            <div className="flex flex-wrap items-center gap-3">
                              <span className="font-bold text-red-400">
                                {adv.id}
                              </span>
                              <span className="font-sans text-zinc-300">
                                {adv.title}
                              </span>
                            </div>
                            <span className="shrink-0 flex items-center gap-1 text-sky-400 hover:underline cursor-pointer">
                              <span>Details</span>
                              <ExternalLink className="h-2.5 w-2.5" />
                            </span>
                          </div>
                        ))}
                      </div>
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
