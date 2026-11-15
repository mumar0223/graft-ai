"use client";

import * as React from "react";
import {
  FileCode,
  Network,
  GitPullRequest,
  Compass,
  MessageSquare,
  Cpu,
} from "lucide-react";
import type { SubAgentResultTab } from "@/lib/ai/types";
import { MarkdownRenderer } from "./markdown-renderer";

interface SwarmTabsProps {
  mainContent?: string;
  subAgentTabs?: SubAgentResultTab[];
  isStreaming?: boolean;
}

/**
 * Top-level SwarmTabs container matching VyaparSetu SwarmTabsCard architecture:
 * Filters active sub-agent tabs. If no sub-agent tabs have started or emitted content yet,
 * renders main content directly without mounting inner tab state.
 * When sub-agent tabs exist, mounts SwarmTabsInner where hooks are unconditionally guaranteed.
 */
export function SwarmTabs({
  mainContent = "",
  subAgentTabs = [],
  isStreaming = false,
}: SwarmTabsProps) {
  // Only mount tabs when the sub-agent has streamed markdown content!
  // No premature tabs with loaders - tabs ONLY appear when text streaming begins.
  // First come, first served: whichever sub-agent streams first gets index 0. Max 10 tabs.
  const activeTabs = (subAgentTabs || [])
    .filter(
      (tab) => typeof tab.markdown === "string" && tab.markdown.trim().length > 0,
    )
    .slice(0, 10);

  const hasTabs = activeTabs.length > 0;
  const hasMainText = Boolean(mainContent && mainContent.trim().length > 0);

  // If no sub-agent tabs exist yet, render main markdown directly (or null)
  if (!hasTabs) {
    return hasMainText ? (
      <MarkdownRenderer content={mainContent} isStreaming={isStreaming} />
    ) : null;
  }

  return (
    <SwarmTabsInner
      activeTabs={activeTabs}
      mainContent={mainContent}
      hasMainText={hasMainText}
      isStreaming={isStreaming}
    />
  );
}

/**
 * Inner component mounted ONLY when active sub-agent tabs exist.
 * Replicates VyaparSetu SwarmTabsCardInner logic:
 * - Unconditional hook allocation
 * - Pure derived activeTabId fallback to index 0 unless explicitly clicked
 * - First come, first served tab persistence with zero tab-switching glitching
 */
function SwarmTabsInner({
  activeTabs,
  mainContent,
  hasMainText,
  isStreaming,
}: {
  activeTabs: SubAgentResultTab[];
  mainContent: string;
  hasMainText: boolean;
  isStreaming: boolean;
}) {
  // Track user manual selection (null until user explicitly clicks a tab)
  const [userSelectedTabId, setUserSelectedTabId] = React.useState<string | null>(null);

  // Stable first-arrival ordering: newly streaming tabs are strictly appended to the right,
  // existing tabs never re-arrange or swap positions.
  const arrivalOrderRef = React.useRef<string[]>([]);
  activeTabs.forEach((tab) => {
    if (!arrivalOrderRef.current.includes(tab.id)) {
      arrivalOrderRef.current.push(tab.id);
    }
  });

  const stableTabs = React.useMemo(() => {
    return [...activeTabs].sort((a, b) => {
      const idxA = arrivalOrderRef.current.indexOf(a.id);
      const idxB = arrivalOrderRef.current.indexOf(b.id);
      return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
    });
  }, [activeTabs]);

  // Lock the very first tab that began streaming so incoming parallel tabs NEVER steal focus or jump
  const initialActiveTabIdRef = React.useRef<string | null>(null);
  if (!initialActiveTabIdRef.current && stableTabs.length > 0) {
    initialActiveTabIdRef.current = stableTabs[0].id;
  }

  const activeTabId =
    userSelectedTabId && stableTabs.some((t) => t.id === userSelectedTabId)
      ? userSelectedTabId
      : initialActiveTabIdRef.current && stableTabs.some((t) => t.id === initialActiveTabIdRef.current)
        ? initialActiveTabIdRef.current
        : stableTabs[0]?.id || "";

  const currentTab =
    stableTabs.find((t) => t.id === activeTabId) || stableTabs[0];

  return (
    <div className="w-full space-y-2.5 font-sans animate-in fade-in duration-200">
      {/* ── Dynamic Tab Bar: Sleek Pills with app crimson horizontal scrolling ── */}
      {stableTabs.length > 0 && (
        <div className="flex items-center gap-1.5 pb-1.5 pt-0.5 overflow-x-auto scrollbar-thin scrollbar-thumb-[#FF2A5F]/40 hover:scrollbar-thumb-[#FF2A5F]/80 scrollbar-track-transparent">
          {stableTabs.map((tab, idx) => {
            const isActive = tab.id === activeTabId;

            return (
              <button
                key={tab.id || `tab-${idx}`}
                type="button"
                onClick={() => setUserSelectedTabId(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-all cursor-pointer whitespace-nowrap select-none shrink-0 ${
                  isActive
                    ? "bg-[#FF2A5F] text-white font-bold shadow-[0_0_12px_rgba(255,42,95,0.35)]"
                    : "text-zinc-400 hover:text-white bg-[#1A0F20] hover:bg-[#25152D] border border-[#2B1832]"
                }`}
              >
                {renderTabIcon(tab.icon || tab.id)}
                <span>{tab.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── Native Content Viewport: Renders currentTab streaming/completed markdown directly (zero placeholder loaders) ── */}
      {currentTab && currentTab.markdown && (
        <div className="w-full text-foreground [&_h1:first-child]:mt-1 [&_h2:first-child]:mt-1 [&_h3:first-child]:mt-1 [&>*:first-child]:mt-0.5">
          <MarkdownRenderer
            content={currentTab.markdown}
            isStreaming={currentTab.status === "calling" || isStreaming}
          />
        </div>
      )}

      {/* ── Head Architect Executive Synthesis (Renders Directly Below Sub-Agent Output) ── */}
      {hasMainText && (
        <div className="pt-2 text-foreground leading-relaxed border-t border-[#25152A]/70 [&_h1:first-child]:mt-1 [&_h2:first-child]:mt-1 [&_h3:first-child]:mt-1">
          <MarkdownRenderer content={mainContent} isStreaming={isStreaming} />
        </div>
      )}
    </div>
  );
}

function renderTabIcon(iconType?: string) {
  const t = (iconType || "").toLowerCase();
  if (t.includes("code") || t.includes("ast"))
    return <FileCode className="h-3.5 w-3.5" />;
  if (t.includes("network") || t.includes("dep") || t.includes("architecture"))
    return <Network className="h-3.5 w-3.5" />;
  if (t.includes("pull") || t.includes("migr"))
    return <GitPullRequest className="h-3.5 w-3.5" />;
  if (t.includes("compass")) return <Compass className="h-3.5 w-3.5" />;
  if (t.includes("cpu") || t.includes("doctor"))
    return <Cpu className="h-3.5 w-3.5" />;
  return <MessageSquare className="h-3.5 w-3.5" />;
}
