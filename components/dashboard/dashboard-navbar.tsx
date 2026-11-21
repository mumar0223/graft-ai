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
    githubUsername?: string | null;
    githubAccessToken?: string | null;
  };
  connectedReposCount?: number;
}

export function DashboardNavbar({
  user,
  connectedReposCount = 0,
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

  const isGitHubConnected = Boolean(user.githubUsername || user.githubAccessToken);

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

          {!isGitHubConnected ? (
            /* Disconnected State: Prominent GitHub Connect Button matching Login Screen */
            <Link
              href="/dashboard/connect"
              className="inline-flex items-center gap-2 rounded-lg border border-[#261829] bg-[#09060C] px-3.5 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-crimson/50 hover:text-white shadow-sm"
            >
              <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
              </svg>
              <span>Connect GitHub</span>
            </Link>
          ) : (
            /* Connected State: Repos Count Pill & Connect Repo Button */
            <>
              <Link
                href="/dashboard/connect"
                className="hidden sm:inline-flex items-center gap-2 rounded-full border border-border bg-secondary/50 backdrop-blur-md px-3 py-1 text-xs font-medium text-emerald-400 shadow-sm hover:bg-secondary/80 transition-colors"
              >
                <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
                <span>{connectedReposCount} Repos Connected</span>
              </Link>

              <Link
                href="/dashboard/connect/import"
                className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-crimson bg-crimson px-3.5 py-1.5 text-xs font-bold text-white shadow-crimson-glow transition-all hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5 stroke-[3]" />
                <span>Connect Repo</span>
              </Link>
            </>
          )}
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
