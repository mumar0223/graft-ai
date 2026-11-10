"use client";

import * as React from "react";
import {
  FileCode,
  Network,
  GitPullRequest,
  Compass,
  MessageSquare,
  Loader2,
} from "lucide-react";
import type { SubAgentResultTab } from "@/lib/ai/types";
import { MarkdownRenderer } from "./markdown-renderer";

interface SwarmTabsProps {
  mainContent?: string;
  subAgentTabs?: SubAgentResultTab[];
}

export function SwarmTabs({ mainContent = "", subAgentTabs = [] }: SwarmTabsProps) {
  const hasSubTabs = Boolean(subAgentTabs && subAgentTabs.length > 0);
  const hasMainText = Boolean(mainContent && mainContent.trim().length > 0);

  // If no sub-agent tabs exist, render main markdown directly
  if (!hasSubTabs) {
    return hasMainText ? <MarkdownRenderer content={mainContent} /> : null;
  }

  const [userSelectedTabId, setUserSelectedTabId] = React.useState<string | null>(null);

  // Default to user selected tab or first tab
  const activeTabId =
    userSelectedTabId && subAgentTabs.some((t) => t.id === userSelectedTabId)
      ? userSelectedTabId
      : subAgentTabs[0]?.id || "";

  // Keep active tab valid if list updates
  React.useEffect(() => {
    if (!subAgentTabs.some((t) => t.id === activeTabId) && subAgentTabs.length > 0) {
      setUserSelectedTabId(subAgentTabs[0].id);
    }
  }, [subAgentTabs, activeTabId]);

  const currentTab = subAgentTabs.find((t) => t.id === activeTabId) || subAgentTabs[0];

  return (
    <div className="w-full space-y-4">
      {/* Sub-Agent Multi-Tab Dossier Card */}
      <div className="w-full rounded-xl border border-[#2B1732] bg-[#120B16]/75 backdrop-blur-md p-3.5 sm:p-4 space-y-3.5 shadow-lg">
        {/* Horizontal Tab Switcher Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 border-b border-[#261829] no-scrollbar">
          {subAgentTabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const isCalling = tab.status === "calling";

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setUserSelectedTabId(tab.id)}
                className={`cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  isActive
                    ? "bg-[#FF2A5F]/15 border border-[#FF2A5F]/40 text-[#FF2A5F] shadow-[0_0_12px_rgba(255,42,95,0.25)]"
                    : "text-zinc-400 hover:text-white hover:bg-[#1A0F20] border border-transparent"
                }`}
              >
                {isCalling ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF2A5F]" />
                ) : (
                  renderTabIcon(tab.icon || tab.id)
                )}
                <span>{tab.title}</span>
                {isCalling && (
                  <span className="text-[10px] font-normal uppercase tracking-wider text-[#FF2A5F] animate-pulse">
                    Live
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Markdown Content Display */}
        <div className="pt-0.5">
          {currentTab?.markdown && currentTab.markdown.trim().length > 0 ? (
            <MarkdownRenderer content={currentTab.markdown} />
          ) : (
            <div className="flex items-center gap-2.5 py-6 px-2 text-xs text-zinc-400">
              <Loader2 className="h-4 w-4 animate-spin text-[#FF2A5F]" />
              <span className="animate-pulse">
                {currentTab?.summary || "Sub-agent streaming findings in parallel..."}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Head Architect Executive Synthesis (Crisp 2-4 sentences rendered below the tabs) */}
      {hasMainText && (
        <div className="pt-1 text-foreground text-[14.5px] leading-relaxed">
          <MarkdownRenderer content={mainContent} />
        </div>
      )}
    </div>
  );
}

function renderTabIcon(iconType?: string) {
  const t = (iconType || "").toLowerCase();
  if (t.includes("code") || t.includes("ast")) return <FileCode className="h-3.5 w-3.5" />;
  if (t.includes("network") || t.includes("dep")) return <Network className="h-3.5 w-3.5" />;
  if (t.includes("pull") || t.includes("migr")) return <GitPullRequest className="h-3.5 w-3.5" />;
  if (t.includes("compass")) return <Compass className="h-3.5 w-3.5" />;
  return <MessageSquare className="h-3.5 w-3.5" />;
}
