"use client";

import * as React from "react";
import { AlertTriangle, Trash2, Database, MessageSquare, X, Loader2 } from "lucide-react";

export interface DisconnectCleanupOptions {
  deleteRepositories: boolean;
  purgeHistory: boolean;
  clearConversations: boolean;
}

interface DisconnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (options: DisconnectCleanupOptions) => Promise<void>;
  repositoryCount: number;
  githubUsername?: string | null;
}

export function DisconnectModal({
  isOpen,
  onClose,
  onConfirm,
  repositoryCount,
  githubUsername,
}: DisconnectModalProps) {
  const [deleteRepositories, setDeleteRepositories] = React.useState(false);
  const [purgeHistory, setPurgeHistory] = React.useState(false);
  const [clearConversations, setClearConversations] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Close on Escape key
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setIsSubmitting(true);
    try {
      await onConfirm({
        deleteRepositories,
        purgeHistory,
        clearConversations,
      });
      onClose();
    } catch (err) {
      console.error("Disconnect error:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity animate-in fade-in duration-200"
        onClick={() => {
          if (!isSubmitting) onClose();
        }}
      />

      {/* Modal Dialog Card */}
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-[#261829] bg-[#09060C]/95 p-6 shadow-2xl shadow-crimson/10 backdrop-blur-xl animate-in zoom-in-95 duration-200 select-none">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="absolute right-4 top-4 rounded-lg p-1 text-muted-foreground hover:bg-secondary/40 hover:text-foreground transition-colors disabled:opacity-50"
          aria-label="Close dialog"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="flex items-start gap-3.5 mb-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/40 bg-red-500/10 text-red-400 shadow-sm">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold font-mono text-foreground tracking-tight">
              Disconnect GitHub Account
            </h3>
            <p className="text-xs text-muted-foreground font-sans leading-relaxed">
              Revokes OAuth access for <strong className="text-zinc-200">@{githubUsername || "connected user"}</strong> and autonomously deletes all Graft webhooks from GitHub.
            </p>
          </div>
        </div>

        {/* Cleanup Options Section */}
        <div className="space-y-3 mb-6">
          <p className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
            Select Resources to Clean Up (Optional)
          </p>

          {/* Option 1: Delete Repositories */}
          <label className="flex items-start gap-3 rounded-xl border border-border/60 bg-secondary/20 p-3 hover:border-crimson/40 hover:bg-secondary/35 transition-colors cursor-pointer">
            <input
              type="checkbox"
              checked={deleteRepositories}
              onChange={(e) => {
                setDeleteRepositories(e.target.checked);
                if (e.target.checked) {
                  setPurgeHistory(true);
                }
              }}
              disabled={isSubmitting}
              className="mt-0.5 h-4 w-4 rounded border-border/80 bg-[#130D16] text-crimson accent-crimson focus:ring-0 focus:ring-offset-0 cursor-pointer"
            />
            <div className="space-y-0.5 flex-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground flex items-center gap-1.5 font-mono">
                  <Trash2 className="h-3.5 w-3.5 text-red-400" />
                  Delete all imported repositories ({repositoryCount})
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-red-500/30 bg-red-500/10 text-red-400">
                  Destructive
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground font-sans leading-normal">
                Removes all {repositoryCount} imported repositories, their 3D architecture graphs, and automated monitoring schedules from Graft.
              </p>
            </div>
          </label>

          {/* Option 2: Purge AST Findings & Scan Jobs */}
          <label
            className={`flex items-start gap-3 rounded-xl border border-border/60 bg-secondary/20 p-3 hover:border-crimson/40 hover:bg-secondary/35 transition-colors cursor-pointer ${
              deleteRepositories ? "opacity-60 cursor-not-allowed" : ""
            }`}
          >
            <input
              type="checkbox"
              checked={purgeHistory || deleteRepositories}
              disabled={deleteRepositories || isSubmitting}
              onChange={(e) => setPurgeHistory(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border/80 bg-[#130D16] text-crimson accent-crimson focus:ring-0 focus:ring-offset-0 cursor-pointer"
            />
            <div className="space-y-0.5 flex-1">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5 font-mono">
                <Database className="h-3.5 w-3.5 text-amber-400" />
                Purge scan history & staged diffs
              </span>
              <p className="text-[11px] text-muted-foreground font-sans leading-normal">
                Deletes all past ScanJobs, deprecation findings, and staged migration diffs while retaining repository links.
              </p>
            </div>
          </label>

          {/* Option 3: Clear AI Chat Sessions */}
          <label className="flex items-start gap-3 rounded-xl border border-border/60 bg-secondary/20 p-3 hover:border-crimson/40 hover:bg-secondary/35 transition-colors cursor-pointer">
            <input
              type="checkbox"
              checked={clearConversations}
              disabled={isSubmitting}
              onChange={(e) => setClearConversations(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border/80 bg-[#130D16] text-crimson accent-crimson focus:ring-0 focus:ring-offset-0 cursor-pointer"
            />
            <div className="space-y-0.5 flex-1">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5 font-mono">
                <MessageSquare className="h-3.5 w-3.5 text-blue-400" />
                Clear AI Archaeologist chat history
              </span>
              <p className="text-[11px] text-muted-foreground font-sans leading-normal">
                Deletes all codebase chat sessions and Agent Studio investigations.
              </p>
            </div>
          </label>
        </div>

        {/* Informational Footer Note */}
        {!deleteRepositories && (
          <div className="mb-6 rounded-lg border border-border/40 bg-[#130D16]/80 p-2.5 text-[11px] text-muted-foreground font-sans">
            💡 If repositories are not deleted, your 3D codebase maps and analysis remain safely saved in Graft as read-only until you reconnect.
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-border/40">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl border border-border/70 bg-secondary/40 px-4 py-2 text-xs font-mono text-foreground hover:bg-secondary/70 transition-colors disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl border border-red-500/80 bg-red-600 px-4 py-2 text-xs font-bold font-mono text-white shadow-lg shadow-red-950/40 hover:bg-red-500 transition-all disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Disconnecting...</span>
              </>
            ) : (
              <span>Confirm Disconnect</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
