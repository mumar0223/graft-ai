"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface RadioOption {
  id: string;
  title: string;
  description: string;
  badge?: string;
  icon?: React.ReactNode;
  meta?: string;
}

interface RadioSelectionCardsProps {
  options: RadioOption[];
  value: string;
  onChange: (value: string) => void;
  name?: string;
  className?: string;
}

export function RadioSelectionCards({
  options,
  value,
  onChange,
  className,
}: RadioSelectionCardsProps) {
  return (
    <div className={cn("grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4", className)}>
      {options.map((option) => {
        const isSelected = value === option.id;
        return (
          <div
            key={option.id}
            role="radio"
            aria-checked={isSelected}
            tabIndex={0}
            onClick={() => onChange(option.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onChange(option.id);
              }
            }}
            className={cn(
              "group relative flex cursor-pointer flex-col justify-between rounded-xl p-5 transition-all duration-300 outline-none backdrop-blur-xl select-none",
              isSelected
                ? "bg-[#130D16] bg-opacity-90 border-[#F43F5E] shadow-[0_0_20px_rgba(244,63,94,0.25)] ring-1 ring-[#F43F5E]/40"
                : "bg-[#130D16]/60 border-[#261829] hover:border-[#F43F5E]/40 hover:bg-[#130D16]/80",
              "border"
            )}
            style={{
              backgroundColor: isSelected
                ? "rgba(244, 63, 94, 0.07)"
                : undefined,
            }}
          >
            {/* Active glow gradient bar at top when selected */}
            {isSelected && (
              <motion.div
                layoutId="active-indicator"
                className="absolute inset-x-0 -top-px h-[2px] bg-gradient-to-r from-transparent via-[#FF2A5F] to-transparent"
                transition={{ duration: 0.25 }}
              />
            )}

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {option.icon && (
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
                      isSelected
                        ? "border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F]"
                        : "border-[#261829] bg-[#09060C] text-zinc-400 group-hover:text-zinc-200"
                    )}
                  >
                    {option.icon}
                  </div>
                )}
                <div>
                  <h4
                    className={cn(
                      "text-sm font-semibold tracking-wide transition-colors",
                      isSelected ? "text-white" : "text-zinc-300 group-hover:text-white"
                    )}
                  >
                    {option.title}
                  </h4>
                  {option.meta && (
                    <span className="text-[11px] font-mono text-zinc-500">
                      {option.meta}
                    </span>
                  )}
                </div>
              </div>

              <div
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all duration-200",
                  isSelected
                    ? "border-[#FF2A5F] bg-[#FF2A5F] text-white shadow-[0_0_10px_rgba(255,42,95,0.5)]"
                    : "border-zinc-700 bg-transparent opacity-60 group-hover:opacity-100"
                )}
              >
                {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-zinc-400">
              {option.description}
            </p>

            {option.badge && (
              <div className="mt-4 flex items-center">
                <span
                  className={cn(
                    "rounded-md border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider",
                    isSelected
                      ? "border-[#FF2A5F]/40 bg-[#FF2A5F]/10 text-[#FF2A5F]"
                      : "border-[#261829] bg-[#09060C] text-zinc-400"
                  )}
                >
                  {option.badge}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
