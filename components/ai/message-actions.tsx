"use client";

import * as React from "react";
import { Check, Copy, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Assistant toolbar button to copy full Markdown response text to clipboard.
 */
export function CopyMessageButton({
  text,
  compact = false,
}: {
  text: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error("Copy failed:", e);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={copied ? "Copied" : "Copy"}
      className={cn(
        "inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors cursor-pointer select-none",
        compact ? "h-6 w-6" : "h-7 w-7"
      )}
    >
      {copied ? (
        <Check className={cn(compact ? "h-3.5 w-3.5" : "h-4 w-4", "text-[#FF2A5F]")} />
      ) : (
        <Copy className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
      )}
    </button>
  );
}

/**
 * Assistant toolbar button to read the response aloud via Web Speech Synthesis.
 */
export function SpeakMessageButton({
  isSpeaking,
  onToggle,
  compact = false,
}: {
  isSpeaking: boolean;
  onToggle: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={isSpeaking ? "Stop reading" : "Read aloud"}
      className={cn(
        "inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer select-none",
        compact ? "h-6 w-6" : "h-7 w-7",
        isSpeaking
          ? "text-[#FF2A5F] bg-[#FF2A5F]/15 hover:bg-[#FF2A5F]/25"
          : "text-muted-foreground hover:text-foreground hover:bg-white/10"
      )}
    >
      {isSpeaking ? (
        <VolumeX className={cn(compact ? "h-3.5 w-3.5" : "h-4 w-4", "text-[#FF2A5F] animate-pulse")} />
      ) : (
        <Volume2 className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
      )}
    </button>
  );
}

