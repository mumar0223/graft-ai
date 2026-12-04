"use client";

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  X,
} from "lucide-react";

export type FloatingToastType = "SUCCESS" | "ERROR" | "INFO";

export interface FloatingToastState {
  type: FloatingToastType;
  message: string;
  actionHref?: string;
  actionLabel?: string;
  actionExternal?: boolean;
}

interface FloatingToastProps {
  toast: FloatingToastState | null;
  onDismiss: () => void;
  durationMs?: number;
}

/**
 * Fixed bottom-right toast overlay that surfaces operation feedback without shifting layout flow.
 * It renders into document.body through a portal: a parent with a filter or backdrop-filter
 * (such as the frosted login card) would otherwise become the containing block for
 * position: fixed and pull the toast inside that card.
 */
export function FloatingToast({
  toast,
  onDismiss,
  durationMs,
}: FloatingToastProps) {
  React.useEffect(() => {
    if (!toast) return;
    const timeout =
      durationMs ??
      (toast.type === "ERROR"
        ? toast.actionHref
          ? 12000
          : 8500
        : toast.type === "SUCCESS" && toast.actionHref
          ? 12000
          : 5500);
    const timer = setTimeout(onDismiss, timeout);
    return () => clearTimeout(timer);
  }, [toast, durationMs, onDismiss]);

  const [portalTarget, setPortalTarget] = React.useState<HTMLElement | null>(null);
  React.useEffect(() => {
    const raf = requestAnimationFrame(() => setPortalTarget(document.body));
    return () => cancelAnimationFrame(raf);
  }, []);

  if (!toast || !portalTarget) return null;

  const paletteClass =
    toast.type === "SUCCESS"
      ? "bg-emerald-950/95 border-emerald-500/50 text-emerald-200 shadow-emerald-950/60"
      : toast.type === "ERROR"
        ? "bg-rose-950/95 border-rose-500/50 text-rose-200 shadow-rose-950/60"
        : "bg-[#1A0E1B]/95 border-[#FF2A5F]/50 text-[#FF6B8E] shadow-[#1A0E1B]/80";

  return (
    createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-50 max-w-md animate-in slide-in-from-bottom-3 duration-200"
    >
      <div
        className={`px-4 py-3 rounded-xl shadow-2xl border text-xs font-mono flex items-start gap-2.5 backdrop-blur-md ${paletteClass}`}
      >
        <div className="mt-0.5 shrink-0">
          {toast.type === "SUCCESS" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : toast.type === "ERROR" ? (
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          ) : (
            <RefreshCw className="w-4 h-4 text-[#FF2A5F] animate-spin" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <p className="leading-relaxed break-words">{toast.message}</p>
          {toast.actionHref && toast.actionLabel && (
            <div>
              {toast.actionExternal ? (
                <a
                  href={toast.actionHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline font-bold hover:opacity-85 transition-opacity"
                >
                  <span>{toast.actionLabel}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <Link
                  href={toast.actionHref}
                  className="inline-flex items-center gap-1 underline font-bold hover:opacity-85 transition-opacity"
                >
                  <span>{toast.actionLabel}</span>
                </Link>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="cursor-pointer shrink-0 rounded p-0.5 opacity-75 hover:opacity-100 transition-opacity"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>,
    portalTarget
    )
  );
}
