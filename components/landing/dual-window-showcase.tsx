"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GitPullRequest, Check, Terminal, Clock, ShieldCheck, Sparkles, FileCode, CheckCircle2 } from "lucide-react";

export function DualWindowShowcase() {
  const [typedText, setTypedText] = React.useState("");
  const targetText = "router.push(url, { scroll: false }); // Modern Next.js 16 API";
  const [phase, setPhase] = React.useState<"deprecated" | "typing" | "completed">("deprecated");

  React.useEffect(() => {
    let timer: NodeJS.Timeout;

    if (phase === "deprecated") {
      timer = setTimeout(() => {
        setPhase("typing");
      }, 1500);
    } else if (phase === "typing") {
      let index = 0;
      const interval = setInterval(() => {
        setTypedText(targetText.slice(0, index + 1));
        index++;
        if (index >= targetText.length) {
          clearInterval(interval);
          setPhase("completed");
        }
      }, 35);
      return () => clearInterval(interval);
    } else if (phase === "completed") {
      timer = setTimeout(() => {
        setTypedText("");
        setPhase("deprecated");
      }, 4500);
    }

    return () => clearTimeout(timer);
  }, [phase]);

  return (
    <div className="relative mx-auto mt-14 max-w-5xl px-2">
      {/* Dynamic Ambient Aura Behind Dual Windows */}
      <div className="pointer-events-none absolute -top-10 left-1/2 h-[350px] w-[600px] -translate-x-1/2 rounded-full bg-[#FF2A5F]/15 blur-[120px]" />

      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ========================================================= */}
        {/* WINDOW A (Left/Main - Simulated GRAFT IDE & AST Scanner) */}
        {/* ========================================================= */}
        <div className="lg:col-span-8 rounded-2xl border border-[#261829] bg-[#130D16]/95 p-1 shadow-[0_15px_60px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
          <div className="rounded-xl border border-white/5 bg-[#09060C] overflow-hidden text-left font-sans">
            {/* Titlebar */}
            <div className="flex h-10 items-center justify-between border-b border-[#261829] bg-[#130D16] px-4">
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-red-500/80" />
                <div className="h-3 w-3 rounded-full bg-yellow-500/80" />
                <div className="h-3 w-3 rounded-full bg-green-500/80" />
                <div className="ml-3 flex items-center gap-1.5 text-xs font-mono text-zinc-400">
                  <FileCode className="h-3.5 w-3.5 text-[#FF2A5F]" />
                  <span>app/checkout/navigation.tsx</span>
                </div>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className="flex items-center gap-1 rounded bg-[#10B981]/15 px-2 py-0.5 text-[#10B981] border border-[#10B981]/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] animate-pulse" />
                  AST Scanner Active
                </span>
              </div>
            </div>

            {/* Code Body with line numbers */}
            <div className="p-5 font-mono text-xs leading-relaxed space-y-1.5 select-none overflow-x-auto min-h-[300px]">
              <div className="text-zinc-600">1  import {"{ useRouter }"} from &quot;next/navigation&quot;;</div>
              <div className="text-zinc-600">2  </div>
              <div className="text-zinc-600">3  export function handleCheckoutRedirect(url: string) {"{"}</div>
              <div className="text-zinc-600">4    const router = useRouter();</div>
              <div className="text-zinc-600">5  </div>

              {/* Line 6: The AST Deprecation Detection Line */}
              <div className="flex items-center">
                <span className="text-zinc-600 w-6">6</span>
                {phase === "deprecated" ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex-1 rounded border border-[#FF2A5F] bg-[#FF2A5F]/15 px-2 py-1 text-red-300 shadow-[0_0_15px_rgba(255,42,95,0.3)] flex items-center justify-between"
                  >
                    <span>
                      <span className="text-red-400 line-through">
                        router.push(url, as, {"{ shallow: true }"});
                      </span>
                    </span>
                    <span className="rounded bg-[#FF2A5F] px-1.5 py-0.2 text-[10px] font-bold text-white uppercase tracking-wider">
                      DEPRECATED NEXT 13+ CALL
                    </span>
                  </motion.div>
                ) : (
                  <div className="flex-1 rounded border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-1 text-emerald-300 flex items-center justify-between">
                    <span>
                      {typedText}
                      {phase === "typing" && (
                        <span className="inline-block w-2 h-4 bg-[#FF2A5F] ml-0.5 animate-pulse align-middle" />
                      )}
                    </span>
                    {phase === "completed" && (
                      <span className="rounded bg-[#10B981]/20 border border-[#10B981]/40 px-1.5 py-0.2 text-[10px] font-bold text-[#10B981] uppercase tracking-wider flex items-center gap-1">
                        <Check className="h-3 w-3" />
                        CODEMOD VERIFIED
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="text-zinc-600">7  {"}"}</div>
              <div className="text-zinc-600">8  </div>
              <div className="text-zinc-600">9  // Automatically reconciled via AST tree rewrite</div>
              <div className="text-zinc-600">10 // Zero regex hallucination • 100% Deterministic</div>
            </div>

            {/* Bottom Status strip */}
            <div className="flex h-9 items-center justify-between border-t border-[#261829] bg-[#130D16] px-4 text-xs font-mono text-zinc-400">
              <span className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-[#FF2A5F]" />
                <span>Compiler: Babel &amp; TypeScript 5.8 AST Engine</span>
              </span>
              <span className="text-[#38BDF8]">UTF-8 • TSX</span>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* WINDOW B (Right/Floating Overlay - Simulated GitHub PR Window) */}
        {/* ========================================================= */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="lg:col-span-4 rounded-2xl border border-[#FF2A5F]/40 bg-[#130D16]/95 p-5 shadow-[0_20px_50px_rgba(255,42,95,0.25)] backdrop-blur-2xl space-y-4"
        >
          {/* PR Header */}
          <div className="flex items-start justify-between border-b border-[#261829] pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/40">
                <GitPullRequest className="h-4 w-4" />
              </div>
              <div>
                <span className="rounded bg-[#10B981]/15 px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#10B981]">
                  Open PR #142
                </span>
                <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  Automated by Graft // Revive
                </div>
              </div>
            </div>
            <div className="text-[11px] font-mono text-[#FF2A5F] flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span>02:00 AM</span>
            </div>
          </div>

          {/* PR Title */}
          <div>
            <h4 className="text-xs font-bold text-white leading-snug">
              chore(modernize): replace 6 deprecated APIs &amp; bump 4 packages
            </h4>
            <p className="text-[11px] text-zinc-400 mt-1 font-mono">
              branch: graft/resurrection-nightly-0200
            </p>
          </div>

          {/* Passing Checks List */}
          <div className="space-y-2 pt-1 font-mono text-[11px]">
            <div className="flex items-center justify-between rounded-lg border border-[#261829] bg-[#09060C] p-2 text-zinc-200">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                <span>AST Syntax Validation</span>
              </span>
              <span className="text-[#10B981] font-bold">Passed</span>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#261829] bg-[#09060C] p-2 text-zinc-200">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Unit Tests Suite</span>
              </span>
              <span className="text-[#10B981] font-bold">42/42 Passed</span>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#261829] bg-[#09060C] p-2 text-zinc-200">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Typecheck (tsc)</span>
              </span>
              <span className="text-[#10B981] font-bold">0 Errors</span>
            </div>
          </div>

          {/* PR Action Button */}
          <div className="pt-2">
            <div className="flex items-center justify-between rounded-xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/10 px-3 py-2 text-xs font-semibold text-[#FF2A5F] shadow-[0_0_15px_rgba(255,42,95,0.2)]">
              <span>Ready to Merge</span>
              <span className="font-mono text-[10px] text-white bg-[#FF2A5F] px-2 py-0.5 rounded">
                Auto-Merge Enabled
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

