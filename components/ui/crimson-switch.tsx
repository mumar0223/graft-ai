"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface CrimsonSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
  label?: string;
  description?: string;
}

export function CrimsonSwitch({
  checked,
  onCheckedChange,
  disabled = false,
  id,
  className,
  label,
  description,
}: CrimsonSwitchProps) {
  // Call useId unconditionally so hook order never changes between renders.
  const generatedId = React.useId();
  const switchId = id || generatedId;

  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      {(label || description) && (
        <label
          htmlFor={switchId}
          className={cn(
            "flex flex-col cursor-pointer select-none",
            disabled && "cursor-not-allowed opacity-50"
          )}
        >
          {label && (
            <span className="text-sm font-medium text-zinc-200">{label}</span>
          )}
          {description && (
            <span className="text-xs text-zinc-400">{description}</span>
          )}
        </label>
      )}

      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A5F]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09060C]",
          checked
            ? "border-[#FF2A5F] bg-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.45)]"
            : "border-[#261829] bg-[#130D16] hover:border-zinc-700",
          disabled && "cursor-not-allowed opacity-50"
        )}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 600, damping: 35 }}
          className={cn(
            "pointer-events-none block h-4 w-4 rounded-full bg-white shadow-md transition-colors my-auto mt-0.5",
            checked ? "ml-6" : "ml-1"
          )}
        />
      </button>
    </div>
  );
}
