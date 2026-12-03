"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  Search,
  GitBranch,
  FolderGit2,
  Check,
  Plus,
  RefreshCw,
  ExternalLink,
  Lock,
  Globe,
} from "lucide-react";
import { FloatingToast, type FloatingToastState } from "@/components/ui/floating-toast";
import { GITHUB_APP_INSTALL_PATH } from "@/lib/github/app-links";

interface GitHubRepoItem {
  id: string;
  name: string;
  fullName: string;
  private: boolean;
  htmlUrl: string;
  description?: string | null;
  language?: string | null;
  defaultBranch: string;
  updatedAt: string;
}

interface ImportReposViewProps {
  initialGitHubRepos: GitHubRepoItem[];
  connectedFullNames: string[];
  githubUsername: string;
  /** True when GITHUB_APP_SLUG is set, so the App's install page can be opened. */
  canInstallOnMoreRepos: boolean;
  /** false when the user has no installation of the Graft GitHub App; null when unknown. */
  appInstalled: boolean | null;
  /** True when GitHub could not be reached for the repository list. */
  loadFailed: boolean;
}

export function ImportReposView({
  initialGitHubRepos,
  connectedFullNames,
  githubUsername,
  canInstallOnMoreRepos,
  appInstalled,
  loadFailed,
}: ImportReposViewProps) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = React.useTransition();
  const refreshList = React.useCallback(() => {
    startRefresh(() => router.refresh());
  }, [router]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [connectedSet, setConnectedSet] = React.useState<Set<string>>(
    new Set(connectedFullNames)
  );
  const [importingFullName, setImportingFullName] = React.useState<string | null>(null);
  const [toast, setToast] = React.useState<FloatingToastState | null>(null);

  const filteredRepos = initialGitHubRepos.filter(
    (repo) =>
      repo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      repo.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (repo.description && repo.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleImport = async (repo: GitHubRepoItem) => {
    setImportingFullName(repo.fullName);

    try {
      const res = await fetch("/api/repositories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: repo.name,
          fullName: repo.fullName,
          githubRepoId: repo.id,
          defaultBranch: repo.defaultBranch,
          language: repo.language || "TypeScript",
          // Lets the server store the 12:00 AM default as one UTC instant.
          utcOffsetMinutes: new Date().getTimezoneOffset(),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to import repository");
      }

      setConnectedSet((prev) => new Set([...prev, repo.fullName]));
      router.refresh();
    } catch (err: any) {
      setToast({
        type: "ERROR",
        message: err.message || "Could not import repository from GitHub.",
      });
    } finally {
      setImportingFullName(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 select-none bg-transparent">
      <div className="w-full max-w-6xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/connect"
                className="text-muted-foreground hover:text-foreground transition-colors inline-flex items-center"
                title="Back to Connected Repositories"
              >
                <ChevronLeft className="h-6 w-6" />
              </Link>
              <h1 className="text-2xl font-extrabold tracking-tight text-foreground font-mono">
                Import Repositories from GitHub
              </h1>
            </div>
            <p className="text-xs text-muted-foreground font-mono">
              Showing real repositories for <strong className="text-foreground">@{githubUsername}</strong> · Select repositories to monitor for nightly AST modernization
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canInstallOnMoreRepos && (
              <a
                href={GITHUB_APP_INSTALL_PATH}
                target="_blank"
                rel="noopener noreferrer"
                title="Opens GitHub in a new tab. Choose which repositories the Graft GitHub App can read and open pull requests on, then come back and refresh."
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white px-3 py-1.5 rounded-lg border border-crimson bg-crimson shadow-crimson-glow hover:bg-crimson/90 transition-colors"
              >
                <span>+ Install on more repositories</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button
              type="button"
              onClick={refreshList}
              disabled={isRefreshing}
              className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-lg border border-border/70 bg-card/75 backdrop-blur-md disabled:opacity-60"
            >
              <RefreshCw className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>{isRefreshing ? "Refreshing..." : "Refresh list"}</span>
            </button>
            <Link
              href="/dashboard/connect"
              className="text-xs font-semibold text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-lg border border-border/70 bg-card/75 backdrop-blur-md"
            >
              Done Importing →
            </Link>
          </div>
        </div>

        {canInstallOnMoreRepos && (
          <p className="text-[11px] text-muted-foreground font-mono">
            This list shows the repositories the Graft GitHub App is installed on, so every one can be scanned and receive pull requests. Missing one? Click Install on more repositories, add it on GitHub, then Refresh list.
          </p>
        )}

        {/* Rounded Search Bar */}
        <div className="relative w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter discovered repositories..."
            className="w-full h-12 rounded-2xl border border-border/80 bg-card/75 backdrop-blur-md pl-11 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus:border-crimson focus:outline-none focus:ring-1 focus:ring-crimson transition-colors"
          />
        </div>

        {/* Repository List */}
        <div className="space-y-3 w-full">
        {filteredRepos.length === 0 ? (
          <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-12 text-center text-muted-foreground text-xs shadow-lg space-y-3">
            {loadFailed ? (
              <p>GitHub could not be reached for your repositories. Try Refresh list in a moment.</p>
            ) : initialGitHubRepos.length === 0 ? (
              <>
                <p className="text-foreground font-semibold">
                  {appInstalled === false
                    ? "The Graft GitHub App is not installed on your account yet."
                    : "The Graft GitHub App has no repositories selected yet."}
                </p>
                <p>Install it on the repositories you want Graft to modernize, then come back and click Refresh list.</p>
                {canInstallOnMoreRepos && (
                  <a
                    href={GITHUB_APP_INSTALL_PATH}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-white px-4 py-2 rounded-lg border border-crimson bg-crimson shadow-crimson-glow hover:bg-crimson/90 transition-colors"
                  >
                    <span>Install the Graft GitHub App</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </>
            ) : (
              <p>No repositories match &quot;{searchQuery}&quot;.</p>
            )}
          </div>
        ) : (
          filteredRepos.map((repo) => {
            const isConnected = connectedSet.has(repo.fullName);
            const isImporting = importingFullName === repo.fullName;

            return (
              <div
                key={repo.id}
                className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-4.5 transition-all hover:border-crimson/40 hover:bg-card/90 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
              >
                {/* Details */}
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-secondary/60 text-foreground mt-0.5">
                    <FolderGit2 className="h-5 w-5 text-crimson" />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-foreground truncate font-mono">
                        {repo.name}
                      </span>
                      {repo.private ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-muted-foreground bg-secondary/80 border border-border/60 px-1.5 py-0.5 rounded">
                          <Lock className="h-2.5 w-2.5" />
                          <span>Private</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-muted-foreground bg-secondary/80 border border-border/60 px-1.5 py-0.5 rounded">
                          <Globe className="h-2.5 w-2.5" />
                          <span>Public</span>
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-muted-foreground line-clamp-1 font-sans">
                      {repo.description || "No repository description provided."}
                    </div>

                    <div className="flex items-center gap-3 text-[11px] font-mono text-muted-foreground pt-0.5">
                      <span>{repo.fullName}</span>
                      <span>•</span>
                      <span>{repo.language || "TypeScript"}</span>
                      <span>•</span>
                      <span>{repo.defaultBranch}</span>
                    </div>
                  </div>
                </div>

                {/* Import Action Button */}
                <div className="shrink-0 flex items-center justify-end">
                  {isConnected ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-2 text-xs font-bold text-emerald-400">
                      <Check className="h-3.5 w-3.5" />
                      <span>Connected</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={isImporting}
                      onClick={() => handleImport(repo)}
                      className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-crimson bg-crimson px-4 py-2 text-xs font-bold text-white shadow-crimson-glow transition-all hover:bg-crimson/90 disabled:opacity-50"
                    >
                      {isImporting ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          <span>Importing...</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>Import &amp; Monitor</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>

    {/* Floating Error Toast */}
    <FloatingToast toast={toast} onDismiss={() => setToast(null)} />
  </div>
);
}

