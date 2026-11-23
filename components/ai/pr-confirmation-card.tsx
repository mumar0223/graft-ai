"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileCode2,
  GitBranch,
  GitPullRequest,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  isSafeGitHubUrl,
  type PrConfirmationCard as PrCardData,
  type PrConfirmationDecision,
  type PrConfirmationResult,
} from "@/lib/ai/pr-confirmation-types";

interface PrConfirmationCardProps {
  card: PrCardData;
  /** Disables the buttons, e.g. while the bubble is still streaming. */
  disabled?: boolean;
  compact?: boolean;
  onDecision: (decision: PrConfirmationDecision) => void;
}

const SEVERITY_CLASS: Record<string, string> = {
  CRITICAL: "text-rose-400",
  HIGH: "text-orange-400",
  MODERATE: "text-amber-400",
  LOW: "text-zinc-400",
};

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "";
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

function ResultReceipt({ result, compact }: { result: PrConfirmationResult; compact?: boolean }) {
  const tone =
    result.outcome === "opened"
      ? { icon: CheckCircle2, label: "Approved · PR opened", color: "text-emerald-400", dot: "bg-emerald-400 shadow-[0_0_8px_#34D399]" }
      : result.outcome === "declined"
        ? { icon: XCircle, label: "Declined", color: "text-zinc-300", dot: "bg-zinc-500" }
        : result.outcome === "failed"
          ? { icon: XCircle, label: "Approved · PR failed", color: "text-rose-300", dot: "bg-rose-500" }
          : {
              icon: AlertTriangle,
              label: result.outcome === "outdated" ? "Approved · Outdated" : "Approved · No longer needed",
              color: "text-amber-300",
              dot: "bg-amber-400",
            };
  const Icon = tone.icon;
  const link = isSafeGitHubUrl(result.prUrl) ? result.prUrl : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className={cn("flex h-2 w-2 rounded-full", tone.dot)} />
        <Icon className={cn("h-3.5 w-3.5", tone.color)} />
        <span className={cn("font-mono uppercase tracking-wider", compact ? "text-[10px]" : "text-[11px]", tone.color)}>
          {tone.label}
        </span>
      </div>
      <p className={cn("text-zinc-300 leading-relaxed break-words", compact ? "text-[11px]" : "text-xs")}>{result.message}</p>
      {result.changedFiles && result.changedFiles.length > 0 && (
        <p className="text-[11px] text-zinc-400 font-mono break-words [overflow-wrap:anywhere]">
          Changed on base: {result.changedFiles.join(", ")}
        </p>
      )}
      {link && (
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors"
        >
          <span>{result.prNumber ? `View PR #${result.prNumber}` : "View on GitHub"}</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

/**
 * In-chat Pull Request approval card. Pending cards show the plan and two
 * buttons; once answered the buttons are replaced by a receipt, and a reload
 * shows only the receipt.
 */
export function PrConfirmationCard({ card, disabled, compact, onDecision }: PrConfirmationCardProps) {
  // Locks the buttons on the first click, before the server confirms.
  const [clicked, setClicked] = React.useState<PrConfirmationDecision | null>(null);
  const plan = card.data;
  const isSecurity = plan.kind === "security_fix";
  const HeaderIcon = isSecurity ? ShieldCheck : GitPullRequest;
  const isPending = card.status === "pending" && !clicked;
  const isProcessing = card.status === "processing" || (card.status === "pending" && Boolean(clicked));
  const decision = card.selected?.decision ?? clicked;

  const handle = (d: PrConfirmationDecision) => {
    if (!isPending || disabled) return;
    setClicked(d);
    onDecision(d);
  };

  return (
    <div
      className={cn(
        "w-full my-3 rounded-2xl border border-[#2D1B33] bg-[#140C1A]/90 font-sans text-foreground shadow-lg animate-in fade-in duration-200 select-text",
        compact ? "p-3 text-[11px]" : "p-4 text-xs"
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#25152A] pb-3 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <HeaderIcon className="h-4 w-4 text-[#FF2A5F] shrink-0" />
          <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 truncate">
            {isSecurity ? "Security Fix PR Approval" : "Pull Request Approval"}
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#1D1022] border border-[#331C3B] font-mono text-[11px] text-zinc-300 min-w-0">
          <GitBranch className="h-3 w-3 text-[#FF2A5F] shrink-0" />
          <span className="truncate">
            {plan.repositoryFullName} · base <strong className="text-white">{plan.baseBranch}</strong>
          </span>
        </div>
      </div>

      {card.status === "submitted" && card.result ? (
        <ResultReceipt result={card.result} compact={compact} />
      ) : (
        <>
          {plan.kind === "security_fix" ? (
            <div className="space-y-1.5">
              {plan.targets.slice(0, 10).map((t) => (
                <div
                  key={t.name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#28192D] bg-[#0E0812] px-2.5 py-1.5 font-mono"
                >
                  <span className="text-white truncate">{t.name}</span>
                  <span className="text-zinc-400">
                    {t.currentVersion ?? "?"} <span className="text-[#FF2A5F]">→</span>{" "}
                    <span className="text-emerald-300">{t.recommendedVersion}</span>
                    <span className={cn("ml-2", SEVERITY_CLASS[t.severity] ?? "text-zinc-400")}>{t.severity}</span>
                  </span>
                </div>
              ))}
              {plan.targets.length > 10 && (
                <p className="text-[11px] text-zinc-500">+{plan.targets.length - 10} more packages</p>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              {plan.prTitle && <p className="text-white font-semibold break-words">{plan.prTitle}</p>}
              {plan.files.map((f) => (
                <div
                  key={f.path}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#28192D] bg-[#0E0812] px-2.5 py-1.5 font-mono"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <FileCode2 className="h-3.5 w-3.5 text-[#FF2A5F] shrink-0" />
                    <span className="truncate text-zinc-200">{f.path}</span>
                  </span>
                  <span className={cn("shrink-0", f.status === "added" ? "text-emerald-300" : "text-sky-300")}>
                    {f.status === "added" ? "new" : "modified"}
                    {f.bytes > 0 ? ` · ${formatBytes(f.bytes)}` : ""}
                  </span>
                </div>
              ))}
              {plan.usesStagedPatches && (
                <p className="text-[11px] text-zinc-500">Built from staged modernization patches.</p>
              )}
            </div>
          )}

          <p className="mt-3 text-[11px] text-zinc-500 leading-relaxed">
            Nothing is written to GitHub until you approve. Graft then re-checks the live repository,
            runs the sandbox gate, and opens the PR on a new branch.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {isProcessing ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF2A5F]" />
                {decision === "reject" ? "Cancelling..." : "Opening pull request..."}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!isPending || disabled}
                  onClick={() => handle("approve")}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#FF2A5F] px-3 py-1.5 text-[11px] font-semibold text-white shadow-crimson-glow transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  <GitPullRequest className="h-3.5 w-3.5" />
                  Approve &amp; Open PR
                </button>
                <button
                  type="button"
                  disabled={!isPending || disabled}
                  onClick={() => handle("reject")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#331C3B] bg-white/5 px-3 py-1.5 text-[11px] font-medium text-zinc-300 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
                >
                  Cancel
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
