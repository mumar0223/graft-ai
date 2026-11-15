"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";

export interface VirtualCursorProps {
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  isClicking?: boolean;
  visible?: boolean;
  label?: string;
  color?: string;
}

export function VirtualCursor({
  x,
  y,
  isClicking = false,
  visible = true,
  label,
  color = "#FF2A5F",
}: VirtualCursorProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{
            opacity: 1,
            scale: isClicking ? 0.9 : 1,
            left: `${x}%`,
            top: `${y}%`,
          }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{
            left: { type: "spring", damping: 26, stiffness: 170, mass: 0.6 },
            top: { type: "spring", damping: 26, stiffness: 170, mass: 0.6 },
            scale: { duration: 0.15 },
            opacity: { duration: 0.2 },
          }}
          className="pointer-events-none absolute z-50 -translate-x-1 -translate-y-1 select-none"
          style={{ willChange: "left, top, transform, opacity" }}
        >
          {/* Click Pulse Ripple Ring */}
          <AnimatePresence>
            {isClicking && (
              <motion.div
                initial={{ scale: 0.4, opacity: 0.95 }}
                animate={{ scale: 2.4, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="absolute -left-3 -top-3 h-10 w-10 rounded-full border-2 border-[#FF2A5F] bg-[#FF2A5F]/25 shadow-[0_0_24px_#FF2A5F]"
              />
            )}
          </AnimatePresence>

          {/* Precision Pointer SVG */}
          <svg
            className="h-6 w-6 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M3 3L10.07 19.97L12.58 12.58L19.97 10.07L3 3Z"
              fill={color}
              stroke="#09060C"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>

          {/* Optional Action Badge */}
          <AnimatePresence>
            {label && (
              <motion.div
                initial={{ opacity: 0, y: 4, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 2, scale: 0.95 }}
                className="ml-4 -mt-2 inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#2B1832] bg-[#130D16]/95 px-2.5 py-1 text-[11px] font-mono font-medium text-white shadow-2xl backdrop-blur-md"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF2A5F] animate-pulse" />
                <span>{label}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
