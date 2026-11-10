"use client";

import * as React from "react";
import { ArrowUp, Loader2, Sparkles, FileCode, Network, GitPullRequest, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface StudioInputProps {
  onSend: (message: string) => void;
  isLoading?: boolean;
  isCentered?: boolean;
  placeholder?: string;
}

export function StudioInput({
  onSend,
  isLoading = false,
  isCentered = false,
  placeholder = "Ask anything to audit AST deprecations, trace dependencies, or modernize repos...",
}: StudioInputProps) {
  const [input, setInput] = React.useState("");
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  // Auto-grow textarea height
  React.useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        160
      )}px`;
    }
  }, [input]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading) {
        handleSend();
      }
    }
  };

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    onSend(input.trim());
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const promptChips = [
    {
      title: "Audit Deprecated AST Syntax",
      desc: "Scan Next.js 16 & React 19 breaking changes across active repos",
      icon: FileCode,
      prompt: "Perform a deep AST deprecation audit across our connected repositories. Check for Next.js 16 and React 19 breaking changes.",
    },
    {
      title: "Trace Dependency Blast Radius",
      desc: "Map caller-callee chains & circular references for core modules",
      icon: Network,
      prompt: "Trace the dependency blast radius for our core App Router modules and show the architectural relationship diagram.",
    },
    {
      title: "Synthesize Migration PR Patch",
      desc: "Generate zero-regression code diffs & dependency bumps",
      icon: GitPullRequest,
      prompt: "Synthesize an automated migration pull request with unified Git diffs to upgrade dependencies and modern APIs.",
    },
    {
      title: "Trigger Nightly Autonomous Sweep",
      desc: "Awaken 5-stage modernization pipeline across connected repositories",
      icon: Clock,
      prompt: "Awaken the Graft Autonomous Modernization Pipeline and run a sweep across our connected repositories.",
    },
  ];

  if (isCentered) {
    return (
      <div className="w-full flex flex-col items-center justify-center animate-in fade-in duration-300">
        {/* Hero Title & Subtitle */}
        <div className="text-center mb-8 max-w-2xl px-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF2A5F]/10 border border-[#FF2A5F]/25 text-[#FF2A5F] text-xs font-mono mb-4 shadow-[0_0_15px_rgba(255,42,95,0.15)]">
            <Sparkles className="h-3 w-3" />
            <span>Autonomous Modernization Swarm</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-2.5">
            What codebase are we modernizing today?
          </h1>

          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            Orchestrate AST auditors, dependency blast radius tracers, and automated PR synthesizers with in-chat intelligence.
          </p>
        </div>

        {/* Centered Input Box */}
        <div className="w-full max-w-2xl px-4">
          <div className="relative rounded-2xl bg-card/85 backdrop-blur-2xl border border-border focus-within:border-crimson/60 focus-within:shadow-crimson-glow transition-all shadow-xl p-2.5">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className="w-full resize-none bg-transparent px-3 py-2 text-xs sm:text-sm text-foreground placeholder-muted-foreground outline-none leading-relaxed min-h-[44px] max-h-[160px] scrollbar-thin"
            />

            <div className="flex items-center justify-between pt-1 px-1">
              <span className="text-[11px] text-zinc-500 font-mono">
                Press Enter to dispatch • Shift + Enter for newline
              </span>

              <button
                type="button"
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className="h-8 w-8 rounded-xl bg-gradient-to-r from-[#FF2A5F] to-[#D91B4B] hover:from-[#FF4575] hover:to-[#FF2A5F] text-white flex items-center justify-center shadow-[0_0_12px_rgba(255,42,95,0.3)] disabled:opacity-30 disabled:shadow-none transition-all cursor-pointer"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ArrowUp className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Suggested Quick Prompt Chips */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl px-4">
          {promptChips.map((chip, idx) => {
            const Icon = chip.icon;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSend(chip.prompt)}
                className="p-3 rounded-xl bg-[#120B16]/70 border border-[#26152B] hover:border-[#FF2A5F]/40 hover:bg-[#180E1E] transition-all text-left group cursor-pointer shadow-xs"
              >
                <div className="flex items-center gap-2 mb-1">
                  <div className="h-6 w-6 rounded-lg bg-[#FF2A5F]/10 border border-[#FF2A5F]/20 flex items-center justify-center text-[#FF2A5F] group-hover:scale-105 transition-transform">
                    <Icon className="h-3 w-3" />
                  </div>
                  <span className="text-xs font-semibold text-zinc-200 group-hover:text-white transition-colors">
                    {chip.title}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 line-clamp-1 leading-normal">
                  {chip.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Pinned Bottom Input Bar (for active chat)
  return (
    <div className="w-full max-w-3xl mx-auto px-4">
      <div className="relative rounded-2xl bg-card/85 backdrop-blur-2xl border border-border focus-within:border-crimson/60 focus-within:shadow-crimson-glow transition-all shadow-2xl p-2.5">
        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full resize-none bg-transparent px-3 py-1.5 text-xs sm:text-sm text-foreground placeholder-muted-foreground outline-none leading-relaxed min-h-[38px] max-h-[160px] scrollbar-thin"
        />

        <div className="flex items-center justify-between pt-1 px-1">
          <span className="text-[10px] text-zinc-500 font-mono">
            Graft Agent Studio
          </span>

          <button
            type="button"
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="h-8 w-8 rounded-xl bg-gradient-to-r from-[#FF2A5F] to-[#D91B4B] hover:from-[#FF4575] hover:to-[#FF2A5F] text-white flex items-center justify-center shadow-[0_0_12px_rgba(255,42,95,0.3)] disabled:opacity-30 disabled:shadow-none transition-all cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ArrowUp className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

