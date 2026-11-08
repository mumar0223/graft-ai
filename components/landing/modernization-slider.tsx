"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, CheckCircle2, ArrowRight, Layers, FileCode, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface DiffSample {
  id: string;
  tabLabel: string;
  title: string;
  description: string;
  diffSummary: string;
  beforeCode: string[];
  afterCode: string[];
  ruleBadge: string;
}

const diffSamples: DiffSample[] = [
  {
    id: "nextjs",
    tabLabel: "Legacy React/Next",
    title: "Pages Router getInitialProps → Next.js 16 Server Component",
    description: "Replaces deprecated client/server shared hydration with clean async Server Component streaming.",
    diffSummary: "+6 lines, -12 lines • 0 regressions • Server Component streaming active",
    ruleBadge: "NEXT_APP_ROUTER_MIGRATION",
    beforeCode: [
      "// Legacy Pages Router Data Fetching",
      "import { NextPageContext } from 'next';",
      "",
      "export default function ProductPage({ product }) {",
      "  return <div>{product.title}</div>;",
      "}",
      "",
      "ProductPage.getInitialProps = async (ctx: NextPageContext) => {",
      "  const res = await fetch(`https://api.domain.com/items/${ctx.query.id}`);",
      "  const product = await res.json();",
      "  return { product };",
      "};",
    ],
    afterCode: [
      "// Modern Next.js 16 App Router Server Component",
      "import { Suspense } from 'react';",
      "",
      "export default async function ProductPage({ params }: { params: { id: string } }) {",
      "  const res = await fetch(`https://api.domain.com/items/${params.id}`);",
      "  const product = await res.json();",
      "",
      "  return (",
      "    <main>",
      "      <h1>{product.title}</h1>",
      "    </main>",
      "  );",
      "}",
    ],
  },
  {
    id: "node",
    tabLabel: "Deprecated Node APIs",
    title: "Unsafe Buffer & Legacy Callbacks → modern TypedArrays & fs/promises",
    description: "Eliminates security vulnerabilities caused by deprecated Node.js constructor calls.",
    diffSummary: "+4 lines, -8 lines • Memory leak eliminated • Zero Buffer allocUnsafe risk",
    ruleBadge: "NODE_SECURITY_MODERNIZATION",
    beforeCode: [
      "// Insecure Deprecated Node.js APIs",
      "const fs = require('fs');",
      "",
      "function loadPayload(path, cb) {",
      "  fs.readFile(path, (err, data) => {",
      "    if (err) return cb(err);",
      "    // Vulnerable deprecated Buffer constructor",
      "    const buf = new Buffer(data.length);",
      "    data.copy(buf);",
      "    cb(null, buf.toString('utf8'));",
      "  });",
      "}",
    ],
    afterCode: [
      "// Modern Safe Node.js Async Promises & Buffer.from",
      "import { readFile } from 'fs/promises';",
      "",
      "export async function loadPayload(path: string): Promise<string> {",
      "  const data = await readFile(path);",
      "  const safeBuffer = Buffer.from(data);",
      "  return safeBuffer.toString('utf-8');",
      "}",
    ],
  },
  {
    id: "dependencies",
    tabLabel: "Outdated Dependencies",
    title: "Prisma 6 schema datasource URL → Prisma 7 defineConfig Split",
    description: "Reconciles Prisma 7 breaking configuration changes across connection poolers.",
    diffSummary: "+8 lines, -3 lines • Prisma 7 Engine Verified • Neon Pooler Compatible",
    ruleBadge: "PRISMA_7_CONFIG_SPLIT",
    beforeCode: [
      "// prisma/schema.prisma (Deprecated in Prisma 7)",
      "datasource db {",
      "  provider = 'postgresql'",
      "  url      = env('DATABASE_URL')",
      "  // url property causes P1012 build error in Prisma 7",
      "}",
      "",
      "generator client {",
      "  provider = 'prisma-client-js'",
      "}",
    ],
    afterCode: [
      "// prisma.config.ts (Prisma 7 Specification)",
      "import 'dotenv/config';",
      "import { defineConfig, env } from 'prisma/config';",
      "",
      "export default defineConfig({",
      "  schema: 'prisma/schema.prisma',",
      "  datasource: {",
      "    url: env('DATABASE_URL'),",
      "  },",
      "});",
    ],
  },
];

export function ModernizationSlider() {
  const [selectedId, setSelectedId] = React.useState("nextjs");
  const currentSample = diffSamples.find((s) => s.id === selectedId) || diffSamples[0];

  return (
    <div className="rounded-2xl border border-[#261829] bg-[#130D16]/95 p-6 shadow-2xl backdrop-blur-2xl">
      {/* Tabs Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#261829] pb-5">
        <div className="flex items-center gap-2">
          {diffSamples.map((sample) => (
            <button
              key={sample.id}
              onClick={() => setSelectedId(sample.id)}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer select-none",
                selectedId === sample.id
                  ? "bg-[#FF2A5F] text-white shadow-[0_0_18px_rgba(255,42,95,0.45)]"
                  : "bg-[#09060C] text-zinc-400 hover:text-white hover:bg-[#261829]"
              )}
            >
              {sample.tabLabel}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400">
          <span className="rounded bg-[#FF2A5F]/15 px-2 py-0.5 text-[#FF2A5F] border border-[#FF2A5F]/30">
            {currentSample.ruleBadge}
          </span>
        </div>
      </div>

      {/* Description */}
      <div className="my-5">
        <h4 className="text-base font-bold text-white">{currentSample.title}</h4>
        <p className="text-xs text-zinc-400 mt-1">{currentSample.description}</p>
      </div>

      {/* Side-by-Side Split View */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentSample.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.25 }}
          className="grid grid-cols-1 lg:grid-cols-2 gap-4 font-mono text-xs"
        >
          {/* Left: BEFORE (Legacy Broken Code) */}
          <div className="rounded-xl border border-red-500/20 bg-[#09060C] p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-red-500/20 pb-2.5 mb-3 text-red-400">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Before: Deprecated / Broken</span>
                </span>
                <span className="text-[10px] bg-red-950/40 px-2 py-0.5 rounded border border-red-500/30">
                  Legacy Syntax
                </span>
              </div>
              <div className="space-y-1 text-zinc-400 leading-relaxed overflow-x-auto select-none">
                {currentSample.beforeCode.map((line, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "px-1.5 py-0.5 rounded",
                      line.includes("getInitialProps") ||
                        line.includes("new Buffer") ||
                        line.includes("url      = env")
                        ? "bg-red-950/50 text-red-300 font-bold border-l-2 border-red-500"
                        : ""
                    )}
                  >
                    <span className="text-zinc-600 inline-block w-5 select-none">{idx + 1}</span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 pt-2 border-t border-red-500/10 text-[10px] text-red-400">
              ✖ Fails modern compiler &amp; Next.js 16 build targets
            </div>
          </div>

          {/* Right: AFTER (Verified Modernized Code) */}
          <div className="rounded-xl border border-[#10B981]/30 bg-[#09060C] p-4 flex flex-col justify-between shadow-[0_0_20px_rgba(16,185,129,0.1)]">
            <div>
              <div className="flex items-center justify-between border-b border-[#10B981]/20 pb-2.5 mb-3 text-[#10B981]">
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>After: Verified Codemod</span>
                </span>
                <span className="text-[10px] bg-[#10B981]/15 px-2 py-0.5 rounded border border-[#10B981]/30 font-bold">
                  Automated Patch
                </span>
              </div>
              <div className="space-y-1 text-zinc-300 leading-relaxed overflow-x-auto select-none">
                {currentSample.afterCode.map((line, idx) => (
                  <div
                    key={idx}
                    className={cn(
                      "px-1.5 py-0.5 rounded",
                      line.includes("async function ProductPage") ||
                        line.includes("Buffer.from") ||
                        line.includes("defineConfig")
                        ? "bg-[#10B981]/15 text-emerald-300 font-bold border-l-2 border-[#10B981]"
                        : ""
                    )}
                  >
                    <span className="text-zinc-600 inline-block w-5 select-none">{idx + 1}</span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 pt-2 border-t border-[#10B981]/10 text-[10px] text-[#10B981] flex items-center justify-between">
              <span>✓ Passes AST parser • Zero regression</span>
              <span className="text-zinc-500 font-mono">100% Type-Safe</span>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Diff Metrics Bar */}
      <div className="mt-5 pt-4 border-t border-[#261829] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-mono text-zinc-400">
        <div className="flex items-center gap-2 text-emerald-400">
          <Sparkles className="h-3.5 w-3.5 text-[#FF2A5F]" />
          <span>{currentSample.diffSummary}</span>
        </div>
        <span className="text-zinc-500">Dual-layer cache verified</span>
      </div>
    </div>
  );
}

