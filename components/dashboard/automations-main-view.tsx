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

export interface RepositoryOption {
  id: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language?: string | null;
  scanEnabled: boolean;
  scanFrequency: string;
  scanHour: number;
  healthScore?: number | null;
  lastScanAt?: string | null;
  nextScanAt?: string | null;
}

interface AutomationsMainViewProps {
  repositories: RepositoryOption[];
  initialRepoId?: string;
}

export function AutomationsMainView({
  repositories,
  initialRepoId,
}: AutomationsMainViewProps) {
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

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 select-none bg-[#09060C]">
      <div className="w-full max-w-7xl mx-auto space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#261829] pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#FF2A5F] shadow-[0_0_8px_#FF2A5F]" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#FF2A5F]">
                Modernization Engine
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Autonomous Modernization Pipelines
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 font-sans">
              Continuous dependency sentinels, AST archaeological scans, and verified GitHub resurrection PRs.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href={selectedRepo ? `/dashboard/automations/schedule?repo=${selectedRepo.id}` : "/dashboard/automations/schedule"}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#28192D] bg-[#140D18] text-xs font-mono font-bold text-zinc-300 hover:text-white hover:border-[#FF2A5F]/40 transition-all shadow-sm"
            >
              <Clock className="h-4 w-4 text-[#FF2A5F]" />
              <span>Configure Schedule & Timings</span>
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
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter connected repositories by name, owner, or language..."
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
                        <div className="flex items-center gap-3">
                          <div
                            className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${
                              isSelected
                                ? "border-[#FF2A5F]/60 bg-[#FF2A5F]/20 text-[#FF2A5F]"
                                : "border-[#28192D] bg-[#0E0812] text-zinc-400"
                            }`}
                          >
                            <FolderGit2 className="h-5 w-5" />
                          </div>

                          <div className="min-w-0 space-y-0.5">
                            <h3 className="text-sm font-bold text-white truncate">
                              {repo.name}
                            </h3>
                            <div className="flex items-center gap-2 text-[10.5px] text-zinc-400 font-mono">
                              <span className="flex items-center gap-1">
                                <GitBranch className="h-3 w-3 text-zinc-500" />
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
                                : "bg-zinc-800 text-zinc-500 border border-zinc-700"
                            }`}
                          >
                            {repo.scanEnabled ? "ARMED & ACTIVE" : "PAUSED"}
                          </span>

                          {repo.healthScore != null ? (
                            <span className="text-[10px] font-mono text-zinc-400 px-2 py-0.5 rounded-md border border-[#28192D] bg-[#0E0812]">
                              Health: {repo.healthScore}%
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono text-zinc-500 px-2 py-0.5 rounded-md border border-[#28192D] bg-[#0E0812]">
                              Unscanned
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Action Button: Configure Schedule */}
                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href={`/dashboard/automations/schedule?repo=${repo.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#28192D] bg-[#0E0812] text-xs font-mono font-bold text-zinc-300 hover:text-white hover:border-[#FF2A5F]/40 hover:bg-[#1A0E1B] transition-all shadow-sm"
                        >
                          <Clock className="h-3.5 w-3.5 text-[#FF2A5F]" />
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
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

