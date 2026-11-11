"use client";

import * as React from "react";
import {
  FileCode,
  Network,
  GitPullRequest,
  Compass,
  MessageSquare,
  Loader2,
  Cpu,
} from "lucide-react";
import type { SubAgentResultTab } from "@/lib/ai/types";
import { MarkdownRenderer } from "./markdown-renderer";

interface SwarmTabsProps {
  mainContent?: string;
  subAgentTabs?: SubAgentResultTab[];
  isStreaming?: boolean;
}

export function SwarmTabs({
  mainContent = "",
  subAgentTabs = [],
  isStreaming = false,
}: SwarmTabsProps) {
  // Only mount tabs when the sub-agent has actually started streaming markdown content!
  // Whichever sub-agent streams first gets index 0 and is displayed. Max 10 tabs.
  const activeTabs = React.useMemo(() => {
    return (subAgentTabs || [])
      .filter(
        (tab) =>
          typeof tab.markdown === "string" && tab.markdown.trim().length > 0,
      )
      .slice(0, 10);
  }, [subAgentTabs]);

  const hasTabs = activeTabs.length > 0;
  const hasMainText = Boolean(mainContent && mainContent.trim().length > 0);

  // If no sub-agent tabs have streamed content yet, render main markdown directly (or null)
  if (!hasTabs) {
    return hasMainText ? (
      <MarkdownRenderer content={mainContent} isStreaming={isStreaming} />
    ) : null;
  }

  const [userSelectedTabId, setUserSelectedTabId] = React.useState<
    string | null
  >(null);

  // Default to user selected tab or first active tab (index 0)
  const activeTabId =
    userSelectedTabId && activeTabs.some((t) => t.id === userSelectedTabId)
      ? userSelectedTabId
      : activeTabs[0]?.id || "";

  // Keep active tab valid if list updates
  React.useEffect(() => {
    if (
      !activeTabs.some((t) => t.id === activeTabId) &&
      activeTabs.length > 0
    ) {
      setUserSelectedTabId(activeTabs[0].id);
    }
  }, [activeTabs, activeTabId]);

  const currentTab =
    activeTabs.find((t) => t.id === activeTabId) || activeTabs[0];

  return (
    <div className="w-full space-y-2 font-sans animate-in fade-in duration-200">
      {/* ── Dynamic Tab Bar: Sleek Pills (VyaparSetu Image 5 Parity, Rendered when count >= 2) ── */}
      {activeTabs.length > 1 && (
        <div className="flex items-center gap-1.5 py-0.5 overflow-x-auto no-scrollbar">
          {activeTabs.map((tab, idx) => {
            const isActive = tab.id === activeTabId;
            const isCalling = tab.status === "calling";

            return (
              <button
                key={tab.id || `tab-${idx}`}
                type="button"
                onClick={() => setUserSelectedTabId(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-all cursor-pointer whitespace-nowrap select-none ${
                  isActive
                    ? "bg-[#FF2A5F] text-white font-bold shadow-[0_0_12px_rgba(255,42,95,0.35)]"
                    : "text-zinc-400 hover:text-white bg-[#1A0F20] hover:bg-[#25152D] border border-[#2B1832]"
                }`}
              >
                {isCalling ? (
                  <Loader2 className="h-3 w-3 animate-spin text-white" />
                ) : (
                  renderTabIcon(tab.icon || tab.id)
                )}
                <span>{tab.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── Native Content Viewport: Renders Directly on Canvas Without Artificial Boxed Cards ── */}
      {currentTab?.markdown && (
        <div className="w-full text-foreground [&_h1:first-child]:mt-1 [&_h2:first-child]:mt-1 [&_h3:first-child]:mt-1 [&>*:first-child]:mt-0.5">
          <MarkdownRenderer
            content={currentTab.markdown}
            isStreaming={isStreaming}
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
