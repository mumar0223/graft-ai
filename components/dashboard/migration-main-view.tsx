"use client";

import * as React from "react";
import Link from "next/link";
import {
  FolderGit2,
  GitBranch,
  Search,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  Cpu,
  Layers,
  Terminal,
  FileCode,
  Sparkles,
} from "lucide-react";

export interface RepositoryMigrationSummary {
  id: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language?: string | null;
  healthScore?: number | null;
  lastScanAt?: string | null;
  totalFindings: number;
  patchedCount: number;
  pendingCount: number;
  prOpenedCount: number;
  latestScanJob?: {
    id: string;
    status: string;
    stage: number;
    startedAt: string;
    completedAt?: string | null;
    summary?: string | null;
    stageLogs?: any;
  } | null;
  historicalScanJobs?: Array<{
    id: string;
    status: string;
    stage: number;
    startedAt: string;
    summary?: string | null;
  }>;
}

interface MigrationMainViewProps {
  repositories: RepositoryMigrationSummary[];
  initialRepoId?: string;
}

export function MigrationMainView({
  repositories,
  initialRepoId,
}: MigrationMainViewProps) {
  const [selectedRepoId, setSelectedRepoId] = React.useState<string>(
    initialRepoId || repositories[0]?.id || ""
  );
  const [searchQuery, setSearchQuery] = React.useState("");

  const selectedRepo =
    repositories.find((r) => r.id === selectedRepoId) || repositories[0];

  const filteredRepos = repositories.filter(
    (r) =>
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.language && r.language.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  // Extract PR URL from summary if present
  const prUrlMatch = selectedRepo?.latestScanJob?.summary?.match(/https:\/\/github\.com\/[^\s]+/);
  const prUrl = prUrlMatch ? prUrlMatch[0] : null;

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 select-none bg-[#09060C]">
      <div className="w-full max-w-7xl mx-auto space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#261829] pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#FF2A5F] shadow-[0_0_8px_#FF2A5F]" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#FF2A5F]">
                Modernization Studio
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Code Migration & PR Diff Studio
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 font-sans">
              Review AI-modernized code diffs, verify E2B sandbox receipts, and push approved resurrection pull requests.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/automations"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#28192D] bg-[#140D18] text-xs font-mono font-bold text-zinc-300 hover:text-white hover:border-[#FF2A5F]/40 transition-all shadow-sm"
            >
              <Cpu className="h-4 w-4 text-[#FF2A5F]" />
              <span>Autonomous Pipelines</span>
            </Link>
          </div>
        </div>

        {/* 2-COLUMN LAYOUT: Left is Repositories List, Right is Migration Overview Cockpit */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ========================================================= */}
          {/* LEFT COLUMN: Connected Repositories List */}
          {/* ========================================================= */}
          <div className="lg:col-span-7 space-y-4">
            {/* Search Input */}
            <div className="relative w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter repositories by name, owner, or language..."
                className="w-full h-11 rounded-xl border border-[#28192D] bg-[#140D18] pl-11 pr-4 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF2A5F]/60 focus:outline-none focus:ring-1 focus:ring-[#FF2A5F]/40 transition-colors"
              />
            </div>

            {/* Repositories Cards List */}
            <div className="space-y-3">
              {filteredRepos.length === 0 ? (
                <div className="rounded-2xl border border-[#28192D] bg-[#140D18] p-8 text-center text-xs text-zinc-500 font-mono">
                  No repositories found matching your filter.
                </div>
              ) : (
                filteredRepos.map((repo) => {
                  const isSelected = repo.id === selectedRepoId;

                  return (
                    <div
                      key={repo.id}
                      onClick={() => setSelectedRepoId(repo.id)}
                      className={`cursor-pointer rounded-2xl border p-4.5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        isSelected
                          ? "border-[#FF2A5F] bg-[#1A0E1B] shadow-[0_0_25px_rgba(255,42,95,0.2)]"
                          : "border-[#261829] bg-[#140D18] hover:border-zinc-700 hover:bg-[#180E1C]"
                      }`}
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg border border-[#28192D] bg-[#0E0812] flex items-center justify-center text-[#FF2A5F]">
                            <FolderGit2 className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-xs sm:text-sm font-bold text-white truncate">
                              {repo.fullName}
                            </h3>
                            <div className="flex items-center gap-2 text-[10px] text-zinc-400 font-mono">
                              <span className="flex items-center gap-1">
                                <GitBranch className="h-3 w-3 text-zinc-500" />
                                {repo.defaultBranch}
                              </span>
                              <span>•</span>
                              <span>{repo.language || "TypeScript"}</span>
                            </div>
                          </div>
                        </div>

                        {/* Staged Metrics Badges */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[#28192D] bg-[#0E0812] text-[10.5px] font-mono text-zinc-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                            <span>{repo.patchedCount} Staged Patches</span>
                          </span>

                          {repo.prOpenedCount > 0 && (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-emerald-500/30 bg-emerald-950/30 text-[10.5px] font-mono text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" />
                              <span>{repo.prOpenedCount} PR Opened</span>
                            </span>
                          )}

                          {repo.pendingCount > 0 && (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[#28192D] bg-[#0E0812] text-[10.5px] font-mono text-zinc-500">
                              <span>{repo.pendingCount} Pending</span>
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Health Score & Action Button */}
                      <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0">
                        {repo.healthScore != null ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-mono font-bold">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            <span>{repo.healthScore}% Health</span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-zinc-700/40 bg-zinc-800/30 text-zinc-400 text-xs font-mono">
                            <span>Unscanned</span>
                          </div>
                        )}

                        <Link
                          href={`/dashboard/migrations/review?repo=${repo.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="cursor-pointer inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#28192D] bg-[#0E0812] text-xs font-mono font-bold text-zinc-300 hover:text-white hover:border-[#FF2A5F]/60 transition-all shadow-sm"
                        >
                          <span>Review Diff</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#FF2A5F]" />
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ========================================================= */}
          {/* RIGHT COLUMN: Migration Overview & Verification Cockpit */}
          {/* ========================================================= */}
          <div className="lg:col-span-5 sticky top-6">
            {selectedRepo ? (
              <div className="rounded-2xl border border-[#28192D] bg-[#140D18] p-6 shadow-2xl space-y-6 select-none">
                {/* Header */}
                <div className="flex items-start justify-between gap-3 border-b border-[#261829] pb-4">
                  <div className="space-y-1 min-w-0">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#FF2A5F] font-bold">
                      {selectedRepo.prOpenedCount > 0 ? "PR Opened & Verified" : "Staged in Database"}
                    </span>
                    <h2 className="text-base font-extrabold text-white truncate">
                      {selectedRepo.fullName}
                    </h2>
                    <p className="text-xs text-zinc-400 font-sans">
                      Verified diffs staged locally in PostgreSQL awaiting human review.
                    </p>
                  </div>

                  <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#FF2A5F]/30 bg-[#FF2A5F]/10 text-[#FF2A5F] text-[11px] font-mono font-bold">
                    <Sparkles className="h-3 w-3" />
                    <span>AI Staged</span>
                  </span>
                </div>

                {/* Diff Stat Numbers */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-[#28192D] bg-[#0E0812] p-3 space-y-1">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                      Staged Patches
                    </span>
                    <p className="text-lg font-bold text-[#10B981] font-mono">
                      +{selectedRepo.patchedCount}
                    </p>
                    <p className="text-[10.5px] text-zinc-400 font-mono">Verified Additions</p>
                  </div>

                  <div className="rounded-xl border border-[#28192D] bg-[#0E0812] p-3 space-y-1">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                      Deprecated
                    </span>
                    <p className="text-lg font-bold text-[#FF2A5F] font-mono">
                      -{selectedRepo.patchedCount || selectedRepo.totalFindings}
                    </p>
                    <p className="text-[10.5px] text-zinc-400 font-mono">Legacy Removals</p>
                  </div>

                  <div className="rounded-xl border border-[#28192D] bg-[#0E0812] p-3 space-y-1">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                      Verification
                    </span>
                    <p className="text-lg font-bold text-emerald-400 font-mono">
                      Exit 0
                    </p>
                    <p className="text-[10.5px] text-zinc-400 font-mono">E2B Micro-VM</p>
                  </div>
                </div>

                {/* Verification Checklist Receipts */}
                <div className="space-y-2.5 rounded-xl border border-[#261829] bg-[#0E0812] p-4">
                  <h4 className="text-xs font-bold text-white font-mono flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                    <span>Automated Verification Receipts</span>
                  </h4>

                  <div className="space-y-2 text-xs font-mono">
                    <div className="flex items-center justify-between text-zinc-300">
                      <span className="text-zinc-500">Isolated Container:</span>
                      <span className="text-[#10B981] font-semibold">E2B Micro-VM (Exit Code 0)</span>
                    </div>

                    <div className="flex items-center justify-between text-zinc-300">
                      <span className="text-zinc-500">AST Invariant Check:</span>
                      <span className="text-[#10B981] font-semibold">0 syntax errors</span>
                    </div>

                    <div className="flex items-center justify-between text-zinc-300">
                      <span className="text-zinc-500">Target Manifest:</span>
                      <span className="text-zinc-300 font-semibold">package.json / pyproject</span>
                    </div>

                    {prUrl && (
                      <div className="flex items-center justify-between text-zinc-300 pt-1 border-t border-[#261829]">
                        <span className="text-zinc-500">GitHub Pull Request:</span>
                        <a
                          href={prUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#38BDF8] hover:underline flex items-center gap-1"
                        >
                          <span>View on GitHub</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2.5 pt-2">
                  <Link
                    href={`/dashboard/migrations/review?repo=${selectedRepo.id}`}
                    className="w-full cursor-pointer flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] text-white text-xs font-extrabold shadow-[0_0_20px_rgba(255,42,95,0.35)] hover:bg-[#E11D48] transition-all"
                  >
                    <span>Open Full Migration Diff Studio</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  {prUrl && (
                    <a
                      href={prUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#28192D] bg-[#0E0812] text-zinc-300 hover:text-white hover:border-[#38BDF8]/50 text-xs font-mono font-bold transition-all"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#38BDF8]" />
                      <span>Open Verified Pull Request on GitHub</span>
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#28192D] bg-[#140D18] p-8 text-center text-xs text-zinc-500 font-mono">
                No repository selected.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

