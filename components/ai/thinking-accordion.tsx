"use client";

import * as React from "react";
import {
  ChevronDown,
  Terminal,
  FileCode,
  Network,
  GitPullRequest,
  Compass,
  Loader2,
  AlertCircle,
} from "lucide-react";
import type { ToolCallItem } from "@/lib/ai/types";

interface ThinkingAccordionProps {
  isStreaming?: boolean;
  toolCalls?: ToolCallItem[];
  completedDurationSeconds?: number;
}

export function ThinkingAccordion({
  isStreaming = false,
  toolCalls = [],
  completedDurationSeconds,
}: ThinkingAccordionProps) {
  const [seconds, setSeconds] = React.useState(0);
  const [isOpen, setIsOpen] = React.useState(false);
  const lastDurationRef = React.useRef(completedDurationSeconds || 0);

  React.useEffect(() => {
    if (!isStreaming) return;
    const start = Date.now() - (lastDurationRef.current > 0 ? lastDurationRef.current * 1000 : 0);
    const interval = setInterval(() => {
      const elapsed = Math.max(1, Math.round((Date.now() - start) / 1000));
      lastDurationRef.current = elapsed;
      setSeconds(elapsed);
    }, 1000);

    return () => clearInterval(interval);
  }, [isStreaming]);

  const hasTools = Boolean(toolCalls && toolCalls.length > 0);

  // When NO tool is called, NEVER show "Thought for..." or any accordion header
  if (!hasTools) {
    return null;
  }

  const resolvedDuration =
    typeof completedDurationSeconds === "number" && completedDurationSeconds > 0
      ? completedDurationSeconds
      : lastDurationRef.current > 0
      ? lastDurationRef.current
      : seconds > 0
      ? seconds
      : undefined;

  const formatted = seconds < 10 ? `0${seconds}` : `${seconds}`;
  const headerText = isStreaming
    ? `Thinking... ${seconds > 0 ? `(${formatted}s)` : ""}`
    : resolvedDuration !== undefined
    ? `Thought for ${resolvedDuration}s`
    : "Thought";

  return (
    <div className="mb-3 select-none font-sans">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1.5 text-[13px] text-zinc-400 hover:text-white transition-colors cursor-pointer pt-0.5 pb-1 group"
      >
        <span
          className={
            isStreaming
              ? "font-medium bg-gradient-to-r from-[#FF2A5F] via-[#F43F5E] to-zinc-400 bg-clip-text text-transparent animate-pulse"
              : "text-zinc-400 group-hover:text-white"
          }
        >
          {headerText}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-zinc-400 group-hover:text-white transition-transform duration-200 ${
            isOpen ? "rotate-0 text-white" : "-rotate-90"
          }`}
        />
      </button>

      {/* Expanded Accordion Body (clean tool actions list only, ZERO thought text, ZERO card wrappers) */}
      {isOpen && (
        <div className="mt-2 pl-2 space-y-2 text-xs text-zinc-300 animate-in fade-in-50 duration-150">
          {toolCalls.map((tc, idx) => {
            const isCalling = tc.status === "calling";
            const isError = tc.status === "error";
            return (
              <div key={idx} className="flex items-center gap-2 py-0.5">
                <span className="shrink-0">
                  {isCalling ? (
                    <Loader2 className="h-3.5 w-3.5 text-[#FF2A5F] animate-spin" />
                  ) : isError ? (
                    <AlertCircle className="h-3.5 w-3.5 text-rose-500" />
                  ) : (
                    renderIcon(tc.icon || tc.toolName)
                  )}
                </span>
                <span className={`text-[12px] font-sans ${isError ? "text-rose-400" : "text-zinc-300"}`}>
                  {tc.summary || `Executed ${tc.toolName}`}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function renderIcon(iconType?: string) {
  const t = (iconType || "").toLowerCase();
  if (t.includes("code") || t.includes("ast")) return <FileCode className="h-3.5 w-3.5 text-[#FF2A5F]" />;
  if (t.includes("network") || t.includes("dep")) return <Network className="h-3.5 w-3.5 text-sky-400" />;
  if (t.includes("pull") || t.includes("migr")) return <GitPullRequest className="h-3.5 w-3.5 text-emerald-400" />;
  if (t.includes("compass")) return <Compass className="h-3.5 w-3.5 text-amber-400" />;
  return <Terminal className="h-3.5 w-3.5 text-zinc-400" />;
}
