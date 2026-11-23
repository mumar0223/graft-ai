"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  FolderGit2,
  ArrowRight,
  Network,
  AlertTriangle,
} from "lucide-react";
import {
  DisconnectModal,
  type DisconnectCleanupOptions,
} from "./disconnect-modal";
import {
  FloatingToast,
  type FloatingToastState,
} from "@/components/ui/floating-toast";

interface RepositoryItem {
  id: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language?: string | null;
  scanEnabled: boolean;
  scanFrequency: string;
  scanHour: number;
  healthScore: number;
  outdatedDepsCount: number;
  deprecatedApisCount: number;
  lastScanAt?: string | null;
}

interface ConnectReposViewProps {
  user: {
    id: string;
    name?: string | null;
    email: string;
    avatarUrl?: string | null;
    githubUsername?: string | null;
    githubAccessToken?: string | null;
  };
  initialRepositories: RepositoryItem[];
}

export function ConnectReposView({
  user,
  initialRepositories,
}: ConnectReposViewProps) {
  const router = useRouter();
  const [repositories, setRepositories] =
    React.useState<RepositoryItem[]>(initialRepositories);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [updatingId, setUpdatingId] = React.useState<string | null>(null);
  const [disconnecting, setDisconnecting] = React.useState(false);
  const [isDisconnectModalOpen, setIsDisconnectModalOpen] =
    React.useState(false);
  const [toast, setToast] = React.useState<FloatingToastState | null>(null);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");
    if (error === "github_already_connected") {
      const existing = params.get("existing") || "another account";
      const ghUser = params.get("ghUser") || "this GitHub account";
      setToast({
        type: "ERROR",
        message: `GitHub account @${ghUser} is already connected to another Graft account (${existing}). Disconnect it there first or sign in to that account.`,
      });
      window.history.replaceState({}, "", window.location.pathname);
    } else if (error) {
      setToast({
        type: "ERROR",
        message: `Failed to connect GitHub: ${decodeURIComponent(error)}`,
      });
      window.history.replaceState({}, "", window.location.pathname);
    } else if (params.get("connected") === "true") {
      setToast({
        type: "SUCCESS",
        message:
          "GitHub account connected successfully! Repositories are now in sync.",
      });
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const isGitHubConnected = Boolean(
    user.githubAccessToken || user.githubUsername,
  );

  const handleConfirmDisconnect = async (options: DisconnectCleanupOptions) => {
    setDisconnecting(true);
    try {
      const res = await fetch("/api/github/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options),
      });
      if (res.ok) {
        if (options.deleteRepositories) {
          setRepositories([]);
        }
        router.refresh();
      }
    } catch (e) {
      console.error("Failed to disconnect GitHub:", e);
    } finally {
      setDisconnecting(false);
    }
  };

  // Filtered repositories based on search input
  const filteredRepositories = repositories.filter(
    (repo) =>
      repo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      repo.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (repo.language &&
        repo.language.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  const activeCount = repositories.filter((r) => r.scanEnabled).length;

  // Toggle scanEnabled state
  const handleToggleScan = async (
    repo: RepositoryItem,
    e: React.MouseEvent,
  ) => {
    e.stopPropagation();
    const newScanEnabled = !repo.scanEnabled;
    setUpdatingId(repo.id);

    // Optimistic UI update
    setRepositories((prev) =>
      prev.map((r) =>
        r.id === repo.id ? { ...r, scanEnabled: newScanEnabled } : r,
      ),
    );

    try {
      const res = await fetch(`/api/repositories/${repo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scanEnabled: newScanEnabled }),
      });
      if (!res.ok) throw new Error("Failed to update repository");
    } catch {
      // Revert optimistic update on failure
      setRepositories((prev) =>
        prev.map((r) =>
          r.id === repo.id ? { ...r, scanEnabled: !newScanEnabled } : r,
        ),
      );
    } finally {
      setUpdatingId(null);
    }
  };

  // =========================================================================
  // STATE A: GITHUB NOT CONNECTED & ZERO REPOSITORIES -> FULL SCREEN CONNECT
  // =========================================================================
  if (!isGitHubConnected && repositories.length === 0) {
    return (
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-16 select-none flex items-center justify-center bg-transparent">
        <div className="flex flex-col sm:flex-row items-center gap-8 max-w-2xl w-full">
          {/* LEFT SIDE: Glowing Crimson GitHub Icon */}
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-crimson/40 bg-crimson/15 text-crimson shadow-crimson-glow">
            <svg
              className="h-12 w-12 fill-current"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
          </div>

          {/* RIGHT SIDE: Text & Connect Button */}
          <div className="flex-1 text-center sm:text-left space-y-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground font-mono">
              Connect Your GitHub Account
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed font-sans">
              Authorize Graft to discover repositories, run automated AST
              deprecation scans every night, and stage verified modernization
              patches for your review.
            </p>

            <div className="pt-2">
              <a
                href="/api/auth/github"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-crimson bg-crimson px-7 text-sm font-bold text-white shadow-crimson-glow transition-all hover:bg-crimson/90"
              >
                <span>Connect GitHub Account</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="pt-1 flex items-center justify-center sm:justify-start gap-2 text-[11px] text-muted-foreground font-mono">
              <span>Client ID: Active</span>
              <span>•</span>
              <span className="text-emerald-400">Direct OAuth 2.0</span>
            </div>
          </div>
        </div>
        <FloatingToast toast={toast} onDismiss={() => setToast(null)} />
      </main>
    );
  }

  // =========================================================================
  // STATE B: REPOSITORIES VIEW (CONNECTED OR PREVIOUSLY IMPORTED)
  // =========================================================================
  return (
    <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 select-none bg-transparent">
      <div className="w-full max-w-6xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground font-mono">
              Connected Repositories
            </h1>
            <p className="text-xs text-muted-foreground font-mono">
              <strong className="text-emerald-400">{activeCount} active</strong>{" "}
              · {repositories.length} imported into Graft · GitHub:{" "}
              {isGitHubConnected ? (
                `@${user.githubUsername || "connected"}`
              ) : (
                <span className="text-red-400">Disconnected</span>
              )}
            </p>
          </div>

          {/* Actions: Disconnect GitHub & Import Repositories */}
          <div className="flex items-center gap-3">
            {isGitHubConnected ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsDisconnectModalOpen(true)}
                  disabled={disconnecting}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-secondary/30 px-3.5 py-2.5 text-xs font-mono text-muted-foreground hover:text-red-400 hover:border-red-500/40 hover:bg-red-500/10 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <span>
                    {disconnecting ? "Disconnecting..." : "Disconnect GitHub"}
                  </span>
                </button>
                <Link
                  href="/dashboard/connect/import"
                  className="inline-flex items-center gap-2 rounded-xl border border-crimson bg-crimson px-4 py-2.5 text-xs font-bold text-white shadow-crimson-glow transition-all hover:bg-crimson/90"
                >
                  <span>+ Import Repositories</span>
                </Link>
              </>
            ) : (
              <a
                href="/api/auth/github"
                className="inline-flex items-center gap-2 rounded-xl border border-crimson bg-crimson px-4 py-2.5 text-xs font-bold text-white shadow-crimson-glow transition-all hover:bg-crimson/90"
              >
                <span>Connect GitHub Account</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            )}
          </div>
        </div>

        {/* Inactive GitHub Notice if Disconnected with Repositories remaining */}
        {!isGitHubConnected && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-200 shadow-sm">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
              <div className="space-y-0.5">
                <p className="text-xs font-bold font-mono text-amber-300">
                  GitHub Connection Inactive
                </p>
                <p className="text-[11px] text-amber-200/80 font-sans">
                  Your repositories and 3D maps remain saved in read-only mode.
                  Reconnect your GitHub account to enable automated sweeps and
                  PR generation.
                </p>
              </div>
            </div>
            <a
              href="/api/auth/github"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-500/20 px-3.5 py-1.5 text-xs font-bold font-mono text-amber-200 hover:bg-amber-500/30 transition-all shrink-0"
            >
              <span>Reconnect Now</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        {/* Full-Width Repository Container */}
        <div className="space-y-4 w-full">
          {/* Rounded Search Bar */}
          <div className="relative w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search installed repositories..."
              className="w-full h-12 rounded-2xl border border-border/80 bg-card/75 backdrop-blur-md pl-11 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus:border-crimson focus:outline-none focus:ring-1 focus:ring-crimson transition-colors"
            />
          </div>

          {/* Repository Cards List */}
          <div className="space-y-3 w-full">
            {filteredRepositories.length === 0 ? (
              <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-12 text-center text-muted-foreground text-xs space-y-3 shadow-lg">
                <p>No repositories connected yet.</p>
                {isGitHubConnected && (
                  <Link
                    href="/dashboard/connect/import"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson hover:underline"
                  >
                    <span>Click here to import from your GitHub account →</span>
                  </Link>
                )}
              </div>
            ) : (
              filteredRepositories.map((repo) => (
                <div
                  key={repo.id}
                  className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-4.5 transition-all hover:border-crimson/40 hover:bg-card/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full shadow-md"
                >
                  {/* Left: Framework Icon Badge + Details */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-secondary/60 text-foreground">
                      <FolderGit2 className="h-5 w-5 text-crimson" />
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-foreground truncate font-mono">
                          {repo.name}
                        </span>
                        <span className="text-[10px] font-mono text-muted-foreground truncate bg-secondary/80 border border-border/60 px-1.5 py-0.5 rounded">
                          {repo.defaultBranch}
                        </span>
                        {repo.language && (
                          <span className="text-[10px] font-mono text-muted-foreground">
                            • {repo.language}
                          </span>
                        )}
                        {!isGitHubConnected && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-300">
                            UNLINKED
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground font-mono truncate">
                        {repo.fullName}
                      </div>
                    </div>
                  </div>

                  {/* Right: Status Pill, Map Link & Smooth Crimson Switch Toggle */}
                  <div className="flex items-center gap-3 shrink-0">
                    <Link
                      href={`/dashboard/codebase-map?repo=${repo.id}`}
                      className="p-1.5 px-2.5 rounded-xl border border-border/70 bg-secondary/60 text-muted-foreground hover:text-foreground hover:border-crimson/40 transition-colors inline-flex items-center gap-1.5 text-xs font-mono"
                      title="Explore Architecture Map"
                    >
                      <Network className="h-3.5 w-3.5 text-crimson" />
                      <span className="hidden sm:inline">Map</span>
                    </Link>

                    <span
                      className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded ${
                        repo.scanEnabled
                          ? "bg-crimson/15 text-crimson border border-crimson/30"
                          : "bg-secondary text-muted-foreground border border-border/60"
                      }`}
                    >
                      {repo.scanEnabled ? "MONITORING" : "PAUSED"}
                    </span>

                    {/* Smooth Toggle Switch */}
                    <button
                      type="button"
                      onClick={(e) => handleToggleScan(repo, e)}
                      disabled={updatingId === repo.id || !isGitHubConnected}
                      title={
                        !isGitHubConnected
                          ? "GitHub disconnected"
                          : repo.scanEnabled
                            ? "Pause automated scans"
                            : "Enable automated scans"
                      }
                      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        repo.scanEnabled ? "bg-crimson" : "bg-neutral-800"
                      } ${updatingId === repo.id || !isGitHubConnected ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                          repo.scanEnabled ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Styled Disconnect Confirmation Dialog */}
      <DisconnectModal
        isOpen={isDisconnectModalOpen}
        onClose={() => setIsDisconnectModalOpen(false)}
        onConfirm={handleConfirmDisconnect}
        repositoryCount={repositories.length}
        githubUsername={user.githubUsername}
      />

      {/* Operation Feedback Toast */}
      <FloatingToast toast={toast} onDismiss={() => setToast(null)} />
    </main>
  );
}
