"use client";

import * as React from "react";
import Link from "next/link";
import { ExternalLink, FileDiff } from "lucide-react";
import {
  formatLiveElapsed,
  formatStageDuration,
  getStageDurationMs,
  getStageStartMs,
  getStageStatus,
  readStageEntry,
  type PipelineRunLike,
  type StageLogEntry,
  type StageStatus,
} from "@/lib/automation/pipeline-stages";

export interface PipelineStageDef {
  id: number;
  name: string;
  subtitle: string;
  key: string;
  details: string;
}

export const PIPELINE_STAGE_DEFINITIONS: PipelineStageDef[] = [
  {
    id: 1,
    name: "Dependency Sentinel",
    subtitle: "Package manifest & semver drift audit",
    key: "step1",
    details: "Scans the package manifest against live registries and OSV.dev to detect drifted and vulnerable dependencies.",
  },
  {
    id: 2,
    name: "Deep AST Archaeologist",
    subtitle: "TypeScript compiler AST scan & blast radius",
    key: "step2",
    details: "Parses the repository's JS/TS files with the TypeScript compiler API, flags deprecated APIs at their exact line, maps which files import each upgraded package, and refreshes the architecture graph and health score.",
  },
  {
    id: 3,
    name: "AI Codemod Synthesizer",
    subtitle: "Structural manifest codemod & AI upgrade notes",
    key: "step3",
    details: "Builds the real updated package.json with a structural JSON edit that changes only the targeted versions, then has Gemini write upgrade notes grounded in the importing files.",
  },
  {
    id: 4,
    name: "Isolated Sandbox Verification",
    subtitle: "Invariant check & sandbox verify (up to 3x)",
    key: "step4",
    details: "Checks that only the declared versions changed, then verifies the exact changed files in an E2B micro-VM (or the static fallback) with up to three self-healing attempts.",
  },
  {
    id: 5,
    name: "Autonomous PR Generation",
    subtitle: "Branch creation & verified GitHub PR synthesis",
    key: "step5",
    details: "Pushes exactly the files Stage 4 verified when Auto-Open PRs is on. Otherwise the verified changes are staged for your review.",
  },
];

export interface StageView {
  status: StageStatus;
  entry: StageLogEntry | null;
  /** Live elapsed label for a running stage, saved duration for a finished one. */
  timeLabel: string | null;
}

/** Everything a stage row needs, read from that stage's own record. */
export function getStageView(
  run: PipelineRunLike | null | undefined,
  stageId: number,
  serverNowMs: number
): StageView {
  const status = getStageStatus(run, stageId);
  const entry = readStageEntry(run?.stageLogs, stageId);

  let timeLabel: string | null = null;
  if (status === "running") {
    const startMs = getStageStartMs(run, stageId);
    timeLabel = startMs !== null ? formatLiveElapsed(serverNowMs - startMs) : null;
  } else if (status !== "pending") {
    if (typeof entry?.duration === "string" && entry.duration) {
      timeLabel = entry.duration;
    } else {
      const ms = getStageDurationMs(entry);
      timeLabel = ms !== null ? formatStageDuration(ms) : null;
    }
  }
  return { status, entry, timeLabel };
}

export const STAGE_BADGE_LABEL: Record<StageStatus, string> = {
  pending: "PENDING",
  running: "RUNNING",
  done: "DONE",
  staged: "STAGED",
  failed: "FAILED",
};

export const STAGE_BADGE_CLASS: Record<StageStatus, string> = {
  pending: "bg-secondary text-muted-foreground border border-border/50",
  running: "bg-crimson/20 text-crimson border border-crimson/40 font-bold",
  done: "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30",
  staged: "bg-amber-500/10 text-amber-400 border border-amber-500/30 font-bold",
  failed: "bg-rose-500/10 text-rose-400 border border-rose-500/30 font-bold",
};

export const STAGE_TIME_CLASS: Record<StageStatus, string> = {
  pending: "text-muted-foreground",
  running: "text-crimson font-bold animate-pulse",
  done: "text-muted-foreground",
  staged: "text-amber-400/80",
  failed: "text-rose-400/80",
};

function isSafeGitHubUrl(url: unknown): url is string {
  return typeof url === "string" && url.startsWith("https://github.com/");
}

interface Stage5ActionProps {
  status: StageStatus;
  entry: StageLogEntry | null;
  repositoryId: string;
  runId: string | undefined;
  size?: "sm" | "lg";
}

/**
 * Stage 5 action. A staged run links to the diff review page, where the user
 * approves the push. An opened PR links to GitHub. Nothing here writes to GitHub.
 */
export function Stage5Action({ status, entry, repositoryId, runId, size = "sm" }: Stage5ActionProps) {
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  if (status === "staged" && runId) {
    const href = `/dashboard/migration-studio/review?repo=${repositoryId}&job=${runId}`;
    return size === "lg" ? (
      <Link
        href={href}
        onClick={stop}
        className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-crimson bg-crimson text-white text-xs font-bold shadow-crimson-glow hover:bg-crimson/90 transition-all"
      >
        <FileDiff className="h-4 w-4" />
        <span>See Code Diff &amp; Approve Push</span>
      </Link>
    ) : (
      <Link
        href={href}
        onClick={stop}
        className="inline-flex items-center gap-1 rounded-lg border border-crimson/60 bg-crimson/15 px-2 py-0.5 text-[10px] font-mono font-bold text-[#FF6B8E] hover:bg-crimson hover:text-white transition-colors"
      >
        <FileDiff className="h-3 w-3" />
        <span>See Code Diff</span>
      </Link>
    );
  }

  if (status === "done" && isSafeGitHubUrl(entry?.prUrl)) {
    const label = entry?.prNumber ? `View PR #${entry.prNumber}` : "View PR";
    return (
      <a
        href={entry.prUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={stop}
        className={
          size === "lg"
            ? "w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 text-xs font-bold hover:bg-emerald-500/25 transition-all"
            : "inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-300 hover:bg-emerald-500/20 transition-colors"
        }
      >
        <span>{label}</span>
        <ExternalLink className={size === "lg" ? "h-4 w-4" : "h-3 w-3"} />
      </a>
    );
  }

  return null;
}
