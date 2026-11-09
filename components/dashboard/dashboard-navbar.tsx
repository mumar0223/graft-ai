"use client";

import * as React from "react";
import { Search, Play, GitBranch } from "lucide-react";
import { NotificationPopover } from "./notification-popover";

interface DashboardNavbarProps {
  user: {
    name?: string | null;
    email: string;
    avatarUrl?: string | null;
  };
  connectedReposCount?: number;
  onTriggerSweep?: () => void;
  isSweeping?: boolean;
}

export function DashboardNavbar({
  user,
  connectedReposCount = 3,
  onTriggerSweep,
  isSweeping = false,
}: DashboardNavbarProps) {
  const [searchQuery, setSearchQuery] = React.useState("");

  return (
    <header className="h-16 min-h-[64px] border-b border-[#261829] bg-[#09060C]/95 backdrop-blur-xl px-6 flex items-center justify-between z-40 shrink-0">
      {/* Left: Command Search */}
      <div className="relative w-full max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search repositories, flagged symbols, PRs... ⌘K"
          className="w-full h-9 rounded-lg border border-[#261829] bg-[#130D16]/90 pl-10 pr-12 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF2A5F]/60 focus:outline-none focus:ring-1 focus:ring-[#FF2A5F]/40 transition-colors"
        />
        <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 select-none">
          ⌘K
        </kbd>
      </div>

      {/* Right: Telemetry pill & Actions */}
      <div className="flex items-center gap-3">
        {/* Notification Center Popover */}
        <NotificationPopover />

        {/* Connected Repos Pill */}
        <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-950/20 px-3 py-1 text-xs font-medium text-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.15)]">
          <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
          <span>{connectedReposCount} Repos Connected</span>
        </div>

        {/* Trigger AST Sweep Button */}
        <button
          type="button"
          onClick={onTriggerSweep}
          disabled={isSweeping}
          className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-[#FF2A5F] bg-[#FF2A5F] px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_0_20px_rgba(255,42,95,0.4)] transition-all hover:bg-[#E11D48] hover:shadow-[0_0_25px_rgba(255,42,95,0.6)] disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>{isSweeping ? "Sweeping AST..." : "Run AST Sweep"}</span>
        </button>
      </div>
    </header>
  );
}

