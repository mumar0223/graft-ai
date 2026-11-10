"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Plus, GitBranch } from "lucide-react";
import { NotificationPopover } from "./notification-popover";
import { CommandSearchDialog } from "./command-search-dialog";

interface DashboardNavbarProps {
  user: {
    name?: string | null;
    email: string;
    avatarUrl?: string | null;
  };
  connectedReposCount?: number;
}

export function DashboardNavbar({
  user,
  connectedReposCount = 3,
}: DashboardNavbarProps) {
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);

  // Global Ctrl+K / Meta+K listener
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <>
      <header className="h-16 min-h-[64px] border-b border-border bg-background/65 backdrop-blur-2xl backdrop-saturate-150 px-6 flex items-center justify-between z-40 shrink-0 transition-colors duration-200">
        {/* Left: Command Search Button / Bar */}
        <div
          onClick={() => setIsSearchOpen(true)}
          className="relative w-full max-w-md cursor-pointer group select-none"
        >
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground group-hover:text-crimson transition-colors" />
          <div className="w-full h-9 rounded-lg border border-border bg-card/75 backdrop-blur-md pl-10 pr-12 text-xs text-muted-foreground flex items-center group-hover:border-crimson/60 group-hover:text-foreground transition-colors">
            <span>Search repositories, flagged symbols, PRs...</span>
          </div>
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded border border-border bg-secondary/80 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground select-none">
            ⌘K
          </kbd>
        </div>

        {/* Right: Telemetry pill & Actions */}
        <div className="flex items-center gap-3">
          {/* Notification Center Popover */}
          <NotificationPopover />

          {/* Connected Repos Pill */}
          <Link
            href="/dashboard"
            className="hidden sm:inline-flex items-center gap-2 rounded-full border border-border bg-secondary/50 backdrop-blur-md px-3 py-1 text-xs font-medium text-emerald-400 shadow-sm hover:bg-secondary/80 transition-colors"
          >
            <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
            <span>{connectedReposCount} Repos Connected</span>
          </Link>

          {/* Primary Action Button: Connect Repo */}
          <Link
            href="/dashboard/connect"
            className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-crimson bg-crimson px-3.5 py-1.5 text-xs font-bold text-white shadow-crimson-glow transition-all hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5 stroke-[3]" />
            <span>Connect Repo</span>
          </Link>
        </div>
      </header>

      {/* Global Command Search Dialog */}
      <CommandSearchDialog
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />
    </>
  );
}
