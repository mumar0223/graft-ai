"use client";

import * as React from "react";
import { FileCode, Network, GitPullRequest, Compass, MessageSquare } from "lucide-react";
import type { SubAgentResultTab } from "@/lib/ai/types";
import { MarkdownRenderer } from "./markdown-renderer";

interface SwarmTabsProps {
  mainContent: string;
  subAgentTabs?: SubAgentResultTab[];
}

export function SwarmTabs({ mainContent, subAgentTabs = [] }: SwarmTabsProps) {
  const [activeTabId, setActiveTabId] = React.useState<string>("main");

  // ONLY render tabs if MULTIPLE agents/tabs exist
  if (!subAgentTabs || subAgentTabs.length <= 1) {
    return <MarkdownRenderer content={mainContent} />;
  }

  const allTabs = [
    {
      id: "main",
      title: "Archeologist",
      icon: "chat",
      markdown: mainContent,
    },
    ...subAgentTabs,
  ];

  const currentTab = allTabs.find((t) => t.id === activeTabId) || allTabs[0];

  return (
    <div className="w-full space-y-3">
      {/* Horizontal Tab Switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#261829] no-scrollbar">
        {allTabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTabId(tab.id)}
              className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                isActive
                  ? "bg-[#FF2A5F]/15 border border-[#FF2A5F]/40 text-[#FF2A5F] shadow-[0_0_12px_rgba(255,42,95,0.25)]"
                  : "text-zinc-400 hover:text-white hover:bg-[#140D18]"
              }`}
            >
              {renderTabIcon(tab.icon || tab.id)}
              <span>{tab.title}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content Display */}
      <div className="pt-1">
        <MarkdownRenderer content={currentTab.markdown} />
      </div>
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

