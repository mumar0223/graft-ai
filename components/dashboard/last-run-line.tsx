"use client";

import * as React from "react";
import Link from "next/link";
import { History } from "lucide-react";
import {
  formatRunAge,
  formatRunTrigger,
  getRunStatusChip,
  type LastRunSummary,
} from "@/lib/automation/last-run";

interface LastRunLineProps {
  run: LastRunSummary;
  repositoryId: string;
  /** Server clock at render time, so the first browser render matches the server HTML. */
  serverNowMs: number;
  className?: string;
}

function formatLocalStart(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
}

/**
 * "Last run 25 Nov, 12:00:04 AM · 3h ago · Scheduled · STAGED".
 *
 * Hydration-safe: the server and the first browser render compute the age from the
 * same server timestamp and show a fixed-width placeholder for the local time. The
 * browser's timezone and clock are applied only after mount.
 */
export function LastRunLine({ run, repositoryId, serverNowMs, className = "" }: LastRunLineProps) {
  const [clock, setClock] = React.useState<{ nowMs: number; mounted: boolean }>({
    nowMs: serverNowMs,
    mounted: false,
  });

  React.useEffect(() => {
    const update = () => setClock({ nowMs: Date.now(), mounted: true });
    const first = setTimeout(update, 0);
    const timer = setInterval(update, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  const chip = getRunStatusChip(run.status);
  const content = (
    <>
      <History className="h-3 w-3 text-crimson shrink-0" />
      <span>Last run</span>
      {clock.mounted ? (
        <span className="text-foreground/90">{formatLocalStart(run.startedAt)}</span>
      ) : (
        <span className="inline-block h-2.5 w-[104px] animate-pulse rounded bg-white/[0.06] align-middle" />
      )}
      <span aria-hidden>·</span>
      <span>{formatRunAge(run.startedAt, clock.nowMs)}</span>
      <span aria-hidden>·</span>
      <span>{formatRunTrigger(run.triggeredBy)}</span>
      <span className={`px-1.5 py-px rounded-full border text-[9.5px] uppercase font-bold ${chip.className}`}>
        {chip.label}
      </span>
    </>
  );

  const baseClass = `flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10.5px] font-mono text-muted-foreground ${className}`;

  if (!run.id) {
    return <div className={baseClass}>{content}</div>;
  }

  return (
    <Link
      href={`/dashboard/automations/pipeline?repo=${repositoryId}&job=${run.id}`}
      onClick={(e) => e.stopPropagation()}
      className={`${baseClass} w-fit hover:text-foreground transition-colors`}
      title="Open this run"
    >
      {content}
    </Link>
  );
}
