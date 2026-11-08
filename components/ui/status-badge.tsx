"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type StatusVariant =
  | "running"
  | "monitoring"
  | "connected"
  | "crimson"
  | "warning"
  | "violet"
  | "idle";

interface StatusBadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: StatusVariant;
  pulse?: boolean;
  label?: string;
  icon?: React.ReactNode;
}

const variantStyles: Record<
  StatusVariant,
  {
    bg: string;
    border: string;
    text: string;
    dot: string;
    glow: string;
  }
> = {
  running: {
    bg: "bg-[#10B981]/10",
    border: "border-[#10B981]/30",
    text: "text-[#10B981]",
    dot: "bg-[#10B981]",
    glow: "shadow-[0_0_10px_rgba(16,185,129,0.35)]",
  },
  monitoring: {
    bg: "bg-[#38BDF8]/10",
    border: "border-[#38BDF8]/30",
    text: "text-[#38BDF8]",
    dot: "bg-[#38BDF8]",
    glow: "shadow-[0_0_10px_rgba(56,189,248,0.35)]",
  },
  connected: {
    bg: "bg-[#10B981]/15",
    border: "border-[#10B981]/40",
    text: "text-[#10B981]",
    dot: "bg-[#10B981]",
    glow: "shadow-[0_0_12px_rgba(16,185,129,0.45)]",
  },
  crimson: {
    bg: "bg-[#FF2A5F]/15",
    border: "border-[#FF2A5F]/40",
    text: "text-[#FF2A5F]",
    dot: "bg-[#FF2A5F]",
    glow: "shadow-[0_0_14px_rgba(255,42,95,0.4)]",
  },
  warning: {
    bg: "bg-[#F59E0B]/10",
    border: "border-[#F59E0B]/30",
    text: "text-[#F59E0B]",
    dot: "bg-[#F59E0B]",
    glow: "shadow-[0_0_10px_rgba(245,158,11,0.35)]",
  },
  violet: {
    bg: "bg-[#A855F7]/10",
    border: "border-[#A855F7]/30",
    text: "text-[#A855F7]",
    dot: "bg-[#A855F7]",
    glow: "shadow-[0_0_10px_rgba(168,85,247,0.35)]",
  },
  idle: {
    bg: "bg-white/5",
    border: "border-white/10",
    text: "text-zinc-400",
    dot: "bg-zinc-400",
    glow: "shadow-none",
  },
};

export function StatusBadge({
  variant = "crimson",
  pulse = true,
  label,
  children,
  icon,
  className,
  ...props
}: StatusBadgeProps) {
  const style = variantStyles[variant];

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold tracking-wider uppercase transition-all duration-300 backdrop-blur-md",
        style.bg,
        style.border,
        style.text,
        style.glow,
        className
      )}
      {...props}
    >
      <span className="relative flex h-2 w-2 items-center justify-center">
        {pulse && (
          <span
            className={cn(
              "absolute inline-flex h-full w-full animate-ping rounded-full opacity-75",
              style.dot
            )}
          />
        )}
        <span
          className={cn(
            "relative inline-flex h-1.5 w-1.5 rounded-full shadow-sm",
            style.dot
          )}
        />
      </span>
      {icon && <span className="flex items-center">{icon}</span>}
      <span>{label || children}</span>
    </div>
  );
}
