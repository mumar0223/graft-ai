"use client";

import * as React from "react";
import { FolderGit2, Check, ArrowRight, ShieldCheck, AlertTriangle, GitBranch, Cpu } from "lucide-react";
import { CustomDropdown, type DropdownOption } from "@/components/ui/custom-dropdown";

export interface RepoItem {
  id: string;
  name: string;
  fullName: string;
  branch?: string;
  language?: string;
  /** Null until the repository has been scanned. */
  healthScore?: number | null;
  deprecatedApisCount?: number;
  outdatedDepsCount?: number;
}

interface InChatRepoSelectorProps {
  repositories: RepoItem[];
  reason?: string;
  submittedValue?: { repoId: string; repoName: string; branch: string } | null;
  onSubmit: (selection: { repoId: string; repoName: string; branch: string }) => void;
  disabled?: boolean;
}

export function InChatRepoSelector({
  repositories = [],
  reason,
  submittedValue = null,
  onSubmit,
  disabled = false,
}: InChatRepoSelectorProps) {
  const [selectedRepoId, setSelectedRepoId] = React.useState<string>(
    submittedValue?.repoId || (repositories.length > 0 ? repositories[0].id : "")
  );
  const [isSubmitted, setIsSubmitted] = React.useState<boolean>(Boolean(submittedValue));

  const selectedRepo = React.useMemo(() => {
    return repositories.find((r) => r.id === selectedRepoId) || repositories[0];
  }, [repositories, selectedRepoId]);

  const dropdownOptions: DropdownOption[] = React.useMemo(() => {
    return repositories.map((r) => ({
      id: r.id,
      label: r.fullName || r.name,
      description: `${r.language || "TypeScript"} • ${typeof r.healthScore === "number" ? `${r.healthScore}% Health` : "Unscanned"}`,
      badge: "main",
    }));
  }, [repositories]);

  const handleSubmit = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!selectedRepo || disabled || isSubmitted) return;

    setIsSubmitted(true);
    onSubmit({
      repoId: selectedRepo.id,
      repoName: selectedRepo.fullName || selectedRepo.name,
      branch: "main",
    });
  };

  // If already confirmed/submitted, render a full-width Markdown Detail Card
  if (isSubmitted || submittedValue) {
    const displayRepo = submittedValue
      ? repositories.find((r) => r.id === submittedValue.repoId) || selectedRepo
      : selectedRepo;

    const repoName = displayRepo?.fullName || displayRepo?.name || submittedValue?.repoName || "repository";
    const branch = submittedValue?.branch || displayRepo?.branch || "main";
    // Null means the repository has not been scanned yet; never show an invented score.
    const health = typeof displayRepo?.healthScore === "number" ? displayRepo.healthScore : null;
    const deprecations = typeof displayRepo?.deprecatedApisCount === "number" ? displayRepo.deprecatedApisCount : 0;
    const outdated = typeof displayRepo?.outdatedDepsCount === "number" ? displayRepo.outdatedDepsCount : 0;
    const lang = displayRepo?.language || "TypeScript";

    return (
      <div className="w-full my-3 rounded-2xl border border-[#2D1B33] bg-[#140C1A]/90 p-4 font-sans text-xs text-foreground shadow-lg animate-in fade-in duration-200">
        <div className="flex items-center justify-between gap-3 border-b border-[#25152A] pb-3 mb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
            <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">Target Repository Selected</span>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#1D1022] border border-[#331C3B] font-mono text-[11px] text-zinc-300">
            <GitBranch className="h-3 w-3 text-[#FF2A5F]" />
            <span>Branch: <strong className="text-white">{branch}</strong></span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-sm font-bold font-mono text-white flex items-center gap-2">
              <FolderGit2 className="h-4 w-4 text-[#FF2A5F]" />
              <span>{repoName}</span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Modernization pipeline armed for syntax tree traversal, breaking change blast radii, and package upgrades.
            </p>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
            <div className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 font-semibold flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>{health === null ? "Unscanned" : `${health}% Health`}</span>
            </div>
            <div className="px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-300 font-semibold flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              <span>{deprecations} Deprecations</span>
            </div>
            <div className="px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/20 text-sky-300 font-semibold flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-sky-400" />
              <span>{outdated} Outdated</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="my-3 w-full rounded-2xl border border-[#2A1730] bg-[#120B16]/95 backdrop-blur-md p-4 shadow-[0_4px_24px_rgba(0,0,0,0.5),0_0_20px_rgba(255,42,95,0.08)] animate-in fade-in slide-in-from-top-2 duration-250 select-none">
      {/* Header with question and locked branch badge */}
      <div className="flex items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FF2A5F]/15 border border-[#FF2A5F]/30 text-[#FF2A5F] shrink-0">
            <FolderGit2 className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-semibold text-white truncate">
            {reason || "Select Target Repository to Modernize"}
          </span>
        </div>

        {/* Branch is locked to main as specified */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#180E1E] border border-[#2F1A35] text-[11px] font-mono text-zinc-300 shrink-0">
          <GitBranch className="h-3 w-3 text-[#FF2A5F]" />
          <span>Branch:</span>
          <span className="font-bold text-white">main</span>
          <span className="text-[9px] uppercase px-1 rounded bg-black/40 text-zinc-400 font-sans border border-white/5">
            Default
          </span>
        </div>
      </div>

      {/* Inline Dropdown Trigger + Submit Button */}
      <div className="flex items-center gap-2.5">
        <div className="flex-1 min-w-0">
          <CustomDropdown
            options={dropdownOptions}
            value={selectedRepoId}
            onChange={(val) => setSelectedRepoId(val)}
            searchable={true}
            searchPlaceholder="Search connected repositories..."
            placeholder="Choose repository..."
            disabled={disabled}
            triggerClassName="w-full h-10 px-3 rounded-xl bg-[#180E1E] border border-[#2F1A35] hover:border-[#FF2A5F]/40 text-xs text-white transition-all shadow-inner"
          />
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!selectedRepoId || disabled}
          className="h-10 px-4 rounded-xl bg-gradient-to-r from-[#FF2A5F] to-[#E01E4F] hover:from-[#FF4272] hover:to-[#FF2A5F] text-white text-xs font-semibold shadow-[0_0_16px_rgba(255,42,95,0.35)] hover:shadow-[0_0_22px_rgba(255,42,95,0.55)] disabled:opacity-40 transition-all cursor-pointer inline-flex items-center gap-1.5 shrink-0"
        >
          <span>Confirm & Modernize</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Live Telemetry Display (shows below dropdown trigger when repo is selected) */}
      {selectedRepo && (
        <div className="mt-3.5 pt-3 border-t border-[#231328] flex flex-wrap items-center gap-2 text-[11px]">
          {/* Health Score */}
          {typeof selectedRepo.healthScore === "number" && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-medium font-mono">
              <ShieldCheck className="h-3 w-3 text-emerald-400" />
              <span>{selectedRepo.healthScore}% Health Score</span>
            </div>
          )}

          {/* AST Deprecations */}
          {typeof selectedRepo.deprecatedApisCount === "number" && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 font-medium font-mono">
              <AlertTriangle className="h-3 w-3 text-amber-400" />
              <span>{selectedRepo.deprecatedApisCount} AST Deprecations</span>
            </div>
          )}

          {/* Outdated Dependencies */}
          {typeof selectedRepo.outdatedDepsCount === "number" && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-300 font-medium font-mono">
              <Cpu className="h-3 w-3 text-sky-400" />
              <span>{selectedRepo.outdatedDepsCount} Outdated Deps</span>
            </div>
          )}

          {/* Language & Nightly Status */}
          <div className="ml-auto inline-flex items-center gap-1.5 text-zinc-400 font-mono text-[10.5px]">
            <span>{selectedRepo.language || "TypeScript"}</span>
            <span>•</span>
            <span className="text-zinc-500">Nightly AST Armed</span>
          </div>
        </div>
      )}
    </div>
  );
}

