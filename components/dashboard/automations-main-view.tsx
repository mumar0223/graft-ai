"use client";

import * as React from "react";
import Link from "next/link";
import {
  FolderGit2,
  GitBranch,
  Search,
  Clock,
  ArrowRight,
  ShieldAlert,
  Play,
  RotateCcw,
} from "lucide-react";
import { PipelineStagesCard } from "./pipeline-stages-card";
import { LastRunLine } from "./last-run-line";
import { pickNewerRun, type LastRunSummary } from "@/lib/automation/last-run";

export interface RepositoryOption {
  id: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language?: string | null;
  scanEnabled: boolean;
  healthScore?: number | null;
  /** The repository's newest run, or null when it has never run. */
  lastRun: LastRunSummary | null;
}

interface AutomationsMainViewProps {
  repositories: RepositoryOption[];
  initialRepoId?: string;
  /** Server clock at render time, for hydration-safe relative times. */
  serverNowMs: number;
}

export function AutomationsMainView({
  repositories,
  initialRepoId,
  serverNowMs,
}: AutomationsMainViewProps) {
  const [selectedRepoId, setSelectedRepoId] = React.useState<string>(
    initialRepoId || repositories[0]?.id || ""
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  // Runs reported live by the pipeline card, keyed by repository.
  const [liveRuns, setLiveRuns] = React.useState<Record<string, LastRunSummary | null>>({});

  const handleRunChange = React.useCallback((repositoryId: string, run: LastRunSummary | null) => {
    setLiveRuns((prev) => {
      const current = prev[repositoryId];
      if (
        current === run ||
        (current &&
          run &&
          current.id === run.id &&
          current.status === run.status &&
          current.startedAt === run.startedAt &&
          current.triggeredBy === run.triggeredBy)
      ) {
        return prev;
      }
      return { ...prev, [repositoryId]: run };
    });
  }, []);

  const selectedRepo =
    repositories.find((r) => r.id === selectedRepoId) || repositories[0];

  const filteredRepos = repositories.filter(
    (r) =>
      r.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.language && r.language.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 select-none bg-transparent">
      <div className="w-full max-w-7xl mx-auto space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-crimson shadow-crimson-glow" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-crimson">
                Modernization Engine
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground font-mono">
              Autonomous Modernization Pipelines
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground font-sans">
              Continuous dependency sentinels, AST archaeological scans, and verified GitHub resurrection PRs.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href={selectedRepo ? `/dashboard/automations/schedule?repo=${selectedRepo.id}` : "/dashboard/automations/schedule"}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border/70 bg-card/75 backdrop-blur-md text-xs font-mono font-bold text-muted-foreground hover:text-foreground hover:border-crimson/50 transition-all shadow-sm"
            >
              <Clock className="h-4 w-4 text-crimson" />
              <span>Configure Schedule &amp; Timings</span>
            </Link>
          </div>
        </div>

        {/* 2-COLUMN LAYOUT: Left is Connected Repositories, Right is Sticky 5-Stage Pipeline Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ========================================================= */}
          {/* LEFT COLUMN: Connected Repositories List (Zero scheduling cards) */}
          {/* ========================================================= */}
          <div className="lg:col-span-7 space-y-4">
            {/* Search Input */}
            <div className="relative w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter connected repositories by name, owner, or language..."
                className="w-full h-11 rounded-xl border border-border/80 bg-card/75 backdrop-blur-md pl-11 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus:border-crimson focus:outline-none focus:ring-1 focus:ring-crimson transition-colors"
              />
            </div>

            {/* Repositories Cards List */}
            <div className="space-y-3">
              {filteredRepos.length === 0 ? (
                <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-8 text-center text-xs text-muted-foreground font-mono shadow-md">
                  No repositories found matching your filter.
                </div>
              ) : (
                filteredRepos.map((repo) => {
                  const isSelected = repo.id === selectedRepoId;
                  const lastRun = pickNewerRun(repo.lastRun, liveRuns[repo.id] ?? null);

                  return (
                    <div
                      key={repo.id}
                      onClick={() => setSelectedRepoId(repo.id)}
                      className={`cursor-pointer rounded-2xl border p-4.5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 backdrop-blur-xl ${
                        isSelected
                          ? "border-crimson/60 bg-card/90 shadow-crimson-glow"
                          : "border-border/70 bg-card/75 hover:border-crimson/40 hover:bg-card/90"
                      }`}
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-center gap-3">
                          <div
                            className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? "border-crimson/60 bg-crimson/20 text-crimson"
                                : "border-border/70 bg-secondary/60 text-muted-foreground"
                            }`}
                          >
                            <FolderGit2 className="h-5 w-5" />
                          </div>

                          <div className="min-w-0 space-y-0.5">
                            <h3 className="text-sm font-bold text-foreground font-mono truncate">
                              {repo.name}
                            </h3>
                            <div className="flex items-center gap-2 text-[10.5px] text-muted-foreground font-mono">
                              <span className="flex items-center gap-1">
                                <GitBranch className="h-3 w-3 text-muted-foreground" />
                                {repo.defaultBranch}
                              </span>
                              <span>•</span>
                              <span>{repo.language || "TypeScript"}</span>
                            </div>
                          </div>
                        </div>

                        {/* Status badging */}
                        <div className="flex items-center gap-2 pt-1">
                          <span
                            className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full ${
                              repo.scanEnabled
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                : "bg-secondary text-muted-foreground border border-border/60"
                            }`}
                          >
                            {repo.scanEnabled ? "ARMED & ACTIVE" : "PAUSED"}
                          </span>

                          {repo.healthScore != null ? (
                            <span className="text-[10px] font-mono text-muted-foreground px-2 py-0.5 rounded-md border border-border/60 bg-secondary/50">
                              Health: {repo.healthScore}%
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono text-muted-foreground px-2 py-0.5 rounded-md border border-border/60 bg-secondary/50">
                              Unscanned
                            </span>
                          )}
                        </div>

                        {lastRun && (
                          <LastRunLine
                            run={lastRun}
                            repositoryId={repo.id}
                            serverNowMs={serverNowMs}
                          />
                        )}
                      </div>

                      {/* Action Button: Configure Schedule */}
                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href={`/dashboard/automations/schedule?repo=${repo.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border/70 bg-secondary/60 text-xs font-mono font-bold text-muted-foreground hover:text-foreground hover:border-crimson/50 hover:bg-secondary transition-all shadow-sm"
                        >
                          <Clock className="h-3.5 w-3.5 text-crimson" />
                          <span>Configure Schedule</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ========================================================= */}
          {/* RIGHT COLUMN: Sticky 5-Stage Pipeline Card (Always Present) */}
          {/* ========================================================= */}
          <div className="lg:col-span-5">
            {selectedRepo && (
              <PipelineStagesCard
                key={selectedRepo.id}
                selectedRepo={selectedRepo}
                fullPageViewUrl={`/dashboard/automations/pipeline?repo=${selectedRepo.id}`}
                onRunChange={handleRunChange}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

