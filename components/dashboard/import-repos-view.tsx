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
}

export function ImportReposView({
  initialGitHubRepos,
  connectedFullNames,
  githubUsername,
}: ImportReposViewProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = React.useState("");
  const [connectedSet, setConnectedSet] = React.useState<Set<string>>(
    new Set(connectedFullNames)
  );
  const [importingFullName, setImportingFullName] = React.useState<string | null>(null);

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
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to import repository");
      }

      setConnectedSet((prev) => new Set([...prev, repo.fullName]));
      router.refresh();
    } catch (err: any) {
      alert(err.message || "Could not import repository.");
    } finally {
      setImportingFullName(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 select-none bg-[#09060C]">
      <div className="w-full max-w-6xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/connect"
                className="text-zinc-400 hover:text-white transition-colors inline-flex items-center"
                title="Back to Connected Repositories"
              >
                <ChevronLeft className="h-6 w-6" />
              </Link>
              <h1 className="text-2xl font-extrabold tracking-tight text-white">
                Import Repositories from GitHub
              </h1>
            </div>
            <p className="text-xs text-zinc-400 font-mono">
              Showing real repositories for <strong className="text-white">@{githubUsername}</strong> · Select repositories to monitor for nightly AST modernization
            </p>
          </div>

          <Link
            href="/dashboard/connect"
            className="text-xs font-semibold text-zinc-400 hover:text-white px-3 py-1.5 rounded-lg border border-[#261829] bg-[#140D18]"
          >
            Done Importing →
          </Link>
        </div>

        {/* Rounded Search Bar */}
        <div className="relative w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter discovered repositories..."
            className="w-full h-12 rounded-2xl border border-[#28192D] bg-[#140D18] pl-11 pr-4 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF2A5F]/60 focus:outline-none focus:ring-1 focus:ring-[#FF2A5F]/40 transition-colors"
          />
        </div>

        {/* Repository List */}
        <div className="space-y-3 w-full">
        {filteredRepos.length === 0 ? (
          <div className="rounded-2xl border border-[#28192D] bg-[#140D18] p-12 text-center text-zinc-500 text-xs">
            No repositories found matching "{searchQuery}".
          </div>
        ) : (
          filteredRepos.map((repo) => {
            const isConnected = connectedSet.has(repo.fullName);
            const isImporting = importingFullName === repo.fullName;

            return (
              <div
                key={repo.id}
                className="rounded-2xl border border-[#28192D] bg-[#140D18] p-4.5 transition-all hover:border-zinc-700 hover:bg-[#180F1E] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                {/* Details */}
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#28192D] bg-[#0E0812] text-white mt-0.5">
                    <FolderGit2 className="h-5 w-5 text-[#FF2A5F]" />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white truncate">
                        {repo.name}
                      </span>
                      {repo.private ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded">
                          <Lock className="h-2.5 w-2.5" />
                          <span>Private</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded">
                          <Globe className="h-2.5 w-2.5" />
                          <span>Public</span>
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-zinc-400 line-clamp-1 font-sans">
                      {repo.description || "No repository description provided."}
                    </div>

                    <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-500 pt-0.5">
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
                      className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] px-4 py-2 text-xs font-bold text-white shadow-[0_0_15px_rgba(255,42,95,0.35)] transition-all hover:bg-[#E11D48] hover:shadow-[0_0_20px_rgba(255,42,95,0.6)] disabled:opacity-50"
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
  </div>
);
}

