"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import {
  Check,
  Copy,
  Terminal,
  Network,
  Loader2,
  AlertTriangle,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Download,
  X,
} from "lucide-react";
import { loadHighlighter, resolveHighlighterLanguage } from "@/lib/highlighter";
import { InlineMarkdownChart } from "./markdown-chart";
import { InlineMarkdownNewsCards } from "./markdown-news-cards";

interface MarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

const mermaidCache = new Map<string, string>();
let mermaidPromise: Promise<typeof import("mermaid").default> | null = null;

function getMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid").then((m) => {
      m.default.initialize({
        startOnLoad: false,
        theme: "dark",
        securityLevel: "loose",
        suppressErrorRendering: true,
        fontFamily: "var(--font-mono), monospace",
        themeVariables: {
          darkMode: true,
          background: "#0E0812",
          mainBkg: "#140D18",
          nodeBorder: "#FF2A5F",
          textColor: "#F8FAFC",
          nodeTextColor: "#F8FAFC",
          labelColor: "#F8FAFC",
          edgeLabelBackground: "#140D18",
          primaryColor: "#FF2A5F",
          primaryTextColor: "#FFFFFF",
          primaryBorderColor: "#FF2A5F",
          lineColor: "#FF2A5F",
          secondaryColor: "#1A0F20",
          tertiaryColor: "#09060C",
          clusterBkg: "#140D18",
          clusterBorder: "#28192D",
          defaultLinkColor: "#FF2A5F",
          titleColor: "#F8FAFC",
        },
      });
      return m.default;
    });
  }
  return mermaidPromise;
}

function cleanMermaidDomErrors() {
  if (typeof document === "undefined") return;
  try {
    const errorEls = document.querySelectorAll(
      "[id^='dmermaid'], .error-icon, .mermaid-error"
    );
    errorEls.forEach((el) => {
      try {
        el.remove();
      } catch {
        // ignore
      }
    });
  } catch {
    // ignore
  }
}

export function MarkdownRenderer({ content, isStreaming }: MarkdownRendererProps) {
  return (
    <div className="w-full text-zinc-200 text-xs sm:text-[13px] leading-relaxed font-sans space-y-3 break-words select-text">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          pre({ children }: any) {
            return <>{children}</>;
          },
          code({ node, className, children, ...props }: any) {
            const match = /language-([\w+-]+)/.exec(className || "");
            const language = match ? match[1] : "";
            const rawCode = String(children).replace(/\n$/, "");
            const isInline = !match && !rawCode.includes("\n");

            if (isInline) {
              return (
                <code className="rounded bg-[#1A0E1B] border border-[#28192D] px-1.5 py-0.5 font-mono text-[11.5px] text-[#FF2A5F] select-text">
                  {children}
                </code>
              );
            }

            const lowerLang = language.toLowerCase();
            const isChartSpec =
              lowerLang === "chart" ||
              lowerLang === "chart-json" ||
              lowerLang === "json-chart" ||
              lowerLang === "recharts" ||
              lowerLang === "xychart" ||
              lowerLang === "xychart-beta" ||
              (lowerLang === "mermaid" && /xychart(?:-beta)?/i.test(rawCode)) ||
              ((lowerLang === "" || lowerLang === "json") &&
                rawCode.trim().startsWith("{") &&
                /"(?:type|chartType)"\s*:\s*"(?:bar|line|area|pie)"/i.test(rawCode) &&
                /"data"\s*:/i.test(rawCode));

            if (isChartSpec) {
              return <InlineMarkdownChart rawJson={rawCode} isStreaming={isStreaming} />;
            }

            const isNewsCardsSpec =
              lowerLang === "news-cards" ||
              lowerLang === "advisory-news" ||
              lowerLang === "security-news" ||
              lowerLang === "news" ||
              ((lowerLang === "" || lowerLang === "json") &&
                /"packageName"|"avoidVersions"/.test(rawCode) &&
                /"items"|"url"/.test(rawCode));

            if (isNewsCardsSpec) {
              return <InlineMarkdownNewsCards rawJson={rawCode} isStreaming={isStreaming} />;
            }

            if (lowerLang === "mermaid") {
              return <MermaidBlock chart={rawCode} isStreaming={isStreaming} />;
            }

            return <ShikiCodeBlock code={rawCode} language={language} isStreaming={isStreaming} />;
          },
          table({ children }: any) {
            return (
              <div className="my-3 overflow-x-auto rounded-xl border border-[#28192D]">
                <table className="w-full border-collapse text-left text-xs font-sans">
                  {children}
                </table>
              </div>
            );
          },
          thead({ children }: any) {
            return <thead className="bg-[#140D18] text-zinc-300 font-semibold border-b border-[#28192D]">{children}</thead>;
          },
          th({ children }: any) {
            return <th className="p-2.5 text-[11px] uppercase tracking-wider font-mono">{children}</th>;
          },
          td({ children }: any) {
            return <td className="p-2.5 border-b border-[#28192D]/60 text-zinc-300 text-xs">{children}</td>;
          },
          h1({ children }: any) {
            return <h1 className="text-base font-extrabold text-white mt-4 mb-2 tracking-tight">{children}</h1>;
          },
          h2({ children }: any) {
            return <h2 className="text-sm font-bold text-white mt-3.5 mb-1.5 tracking-tight">{children}</h2>;
          },
          h3({ children }: any) {
            return <h3 className="text-xs font-bold text-white mt-3 mb-1">{children}</h3>;
          },
          ul({ children }: any) {
            return <ul className="list-disc pl-5 space-y-1 my-2 text-zinc-300">{children}</ul>;
          },
          ol({ children }: any) {
            return <ol className="list-decimal pl-5 space-y-1 my-2 text-zinc-300">{children}</ol>;
          },
          p({ children }: any) {
            return <div className="my-1.5 leading-relaxed">{children}</div>;
          },
          blockquote({ children }: any) {
            return (
              <blockquote className="border-l-2 border-[#FF2A5F] pl-3 italic text-zinc-400 my-2">
                {children}
              </blockquote>
            );
          },
          a({ href, children }: { href?: string; children?: React.ReactNode }) {
            const rawHref = typeof href === "string" ? href.trim() : "";
            const isSafeHttp = /^https?:\/\//i.test(rawHref);
            if (!isSafeHttp) {
              return <span className="text-sky-400 underline">{children}</span>;
            }
            return (
              <a
                href={rawHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-400 hover:text-sky-300 underline decoration-sky-400/50 underline-offset-2 transition-colors"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

const shikiLineCache = new Map<string, React.ReactNode[][]>();

function setShikiCache(key: string, lines: React.ReactNode[][]) {
  if (shikiLineCache.size > 250) {
    const oldestKey = shikiLineCache.keys().next().value;
    if (oldestKey) shikiLineCache.delete(oldestKey);
  }
  shikiLineCache.set(key, lines);
}

function ShikiCodeBlock({
  code,
  language,
  isStreaming,
}: {
  code: string;
  language: string;
  isStreaming?: boolean;
}) {
  const normalizedLang = (language || "").toLowerCase().trim();
  const resolvedLang = React.useMemo(
    () => resolveHighlighterLanguage(normalizedLang),
    [normalizedLang]
  );
  const cacheKey = resolvedLang ? `${resolvedLang}::${code}` : "";
  const [asyncResult, setAsyncResult] = React.useState<{
    key: string;
    lines: React.ReactNode[][];
  } | null>(() => {
    const cached = cacheKey ? shikiLineCache.get(cacheKey) : undefined;
    return cached ? { key: cacheKey, lines: cached } : null;
  });

  const highlightedLines = cacheKey
    ? shikiLineCache.get(cacheKey) ?? (asyncResult?.key === cacheKey ? asyncResult.lines : null)
    : null;

  React.useEffect(() => {
    if (!resolvedLang || !code || shikiLineCache.has(cacheKey)) {
      return;
    }

    let cancelled = false;
    const runHighlight = async () => {
      try {
        const highlighter = await loadHighlighter(resolvedLang);
        if (!highlighter || cancelled) return;
        const result = highlighter.highlight(code);
        if (cancelled) return;
        setShikiCache(cacheKey, result.lines);
        setAsyncResult({ key: cacheKey, lines: result.lines });
      } catch {
        // Fallback to plain monospace lines cleanly
      }
    };

    if (isStreaming) {
      const timer = setTimeout(runHighlight, 45);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    runHighlight();
    return () => {
      cancelled = true;
    };
  }, [cacheKey, code, resolvedLang, isStreaming]);

  const rawLines = React.useMemo(() => code.split("\n"), [code]);
  const isDiff =
    normalizedLang === "diff" || normalizedLang === "patch" || normalizedLang === "udiff";

  return (
    <div className="my-3 rounded-xl border border-[#28192D] bg-[#0B0710] overflow-hidden text-xs shadow-inner">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#28192D] bg-[#140D18] text-[11px] text-zinc-400 font-mono select-none">
        <div className="flex items-center gap-1.5">
          <Terminal className="h-3 w-3 text-[#FF2A5F]" />
          <span className="lowercase">{resolvedLang || normalizedLang || "code"}</span>
        </div>
        <CopyButton text={code} />
      </div>
      <pre className="py-3 overflow-x-auto font-mono text-[11.5px] leading-relaxed text-[#A9B1D6] select-text">
        <code className="block min-w-max">
          {(highlightedLines ?? rawLines).map((lineItem, idx) => {
            const rawLine = rawLines[idx] ?? "";
            let diffRowClass = "";
            let fallbackTextColor = "";

            if (isDiff) {
              if (rawLine.startsWith("+") && !rawLine.startsWith("+++")) {
                diffRowClass = "bg-emerald-500/10 border-l-2 border-emerald-400/70";
                fallbackTextColor = "text-emerald-300";
              } else if (rawLine.startsWith("-") && !rawLine.startsWith("---")) {
                diffRowClass = "bg-[#FF2A5F]/12 border-l-2 border-[#FF2A5F]/80";
                fallbackTextColor = "text-[#FF6B8E]";
              } else if (rawLine.startsWith("@@")) {
                diffRowClass = "bg-[#28192D]/50";
                fallbackTextColor = "text-sky-300";
              }
            }

            const renderedLine = Array.isArray(lineItem) ? (
              lineItem.length > 0 ? (
                lineItem
              ) : (
                <span>{" "}</span>
              )
            ) : (
              <span className={fallbackTextColor}>{lineItem || " "}</span>
            );

            return (
              <span
                key={idx}
                className={`block px-3.5 min-h-[18.5px] ${diffRowClass}`}
              >
                {renderedLine}
              </span>
            );
          })}
        </code>
      </pre>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      type="button"
      className="cursor-pointer select-none inline-flex items-center gap-1 text-zinc-400 hover:text-white transition-colors"
      title="Copy to clipboard"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-400" />
          <span className="text-[10px] text-emerald-400">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span className="text-[10px]">Copy</span>
        </>
      )}
    </button>
  );
}

function MermaidBlock({ chart, isStreaming }: { chart: string; isStreaming?: boolean }) {
  const rawChart = chart.trim();
  const [svgHtml, setSvgHtml] = React.useState<string | null>(
    () => mermaidCache.get(rawChart) ?? null
  );
  const [showSource, setShowSource] = React.useState(false);
  const [hasSyntaxError, setHasSyntaxError] = React.useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = React.useState(false);

  React.useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(async () => {
      try {
        const cached = mermaidCache.get(rawChart);
        if (cached) {
          if (isMounted) {
            setSvgHtml(cached);
            setHasSyntaxError(false);
          }
          return;
        }

        const mermaid = await getMermaid();
        
        // Pre-validate diagram syntax if parse is supported
        if (typeof mermaid.parse === "function") {
          const isValid = await mermaid.parse(rawChart, { suppressErrors: true });
          if (!isValid) {
            cleanMermaidDomErrors();
            return;
          }
        }

        const renderId = `graft_diag_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
        const { svg } = await mermaid.render(renderId, rawChart);
        cleanMermaidDomErrors();

        // Ensure max-width is 100% and SVG has explicit responsive dimensions so it never collapses to 0px
        const cleanedSvg = svg
          .replace(/max-width:\s*[\d.]+px;?/gi, "max-width: 100%;")
          .replace(/<svg\s+([^>]*)\s*>/i, (match, attrs) => {
            let nextAttrs = attrs;
            if (!nextAttrs.includes("width=")) {
              nextAttrs = `width="100%" ${nextAttrs}`;
            }
            return `<svg ${nextAttrs}>`;
          });
        mermaidCache.set(rawChart, cleanedSvg);

        if (isMounted) {
          setSvgHtml(cleanedSvg);
          setHasSyntaxError(false);
        }
      } catch (_err) {
        cleanMermaidDomErrors();
        if (isMounted) {
          if (!isStreaming) {
            setHasSyntaxError(true);
          }
        }
      }
    }, 150);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [rawChart, isStreaming]);

  // Loading Skeleton: Fixed height h-[320px] identical to the rendered diagram
  if (!svgHtml) {
    if (hasSyntaxError && !isStreaming) {
      return (
        <div className="my-3 h-[320px] w-full rounded-xl border border-[#28192D] bg-[#0E0812] overflow-hidden flex flex-col shadow-sm">
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#28192D] bg-[#140D18] text-[11px] text-zinc-400 font-mono shrink-0 select-none">
            <div className="flex items-center gap-1.5 text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Diagram Source (Incomplete Syntax)</span>
            </div>
            <CopyButton text={rawChart} />
          </div>
          <pre className="flex-1 p-3 overflow-auto font-mono text-[11px] text-zinc-300">
            <code>{rawChart}</code>
          </pre>
        </div>
      );
    }

    return (
      <div className="my-3 h-[320px] w-full rounded-xl border border-[#28192D] bg-[#0E0812] flex flex-col items-center justify-center gap-3 p-6 select-none animate-pulse">
        <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
          <Loader2 className="h-4 w-4 text-[#FF2A5F] animate-spin" />
          <span>Synthesizing architectural call graph & blast radius...</span>
        </div>
        <div className="w-56 h-1 rounded-full bg-zinc-800/80 overflow-hidden">
          <div className="h-full bg-gradient-to-r from-transparent via-[#FF2A5F] to-transparent animate-[shimmer_1.5s_infinite]" />
        </div>
        <span className="text-[11px] font-mono text-zinc-600">
          Generating AST node topology
        </span>
      </div>
    );
  }

  // Rendered Diagram: Exact same fixed height h-[320px] so ZERO UI/height shifting occurs!
  return (
    <>
      <div className="my-3 h-[320px] w-full rounded-xl border border-[#28192D] bg-[#0E0812] overflow-hidden flex flex-col shadow-sm">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#28192D] bg-[#140D18] text-[11px] text-zinc-400 font-mono shrink-0 select-none">
          <div className="flex items-center gap-1.5 text-zinc-300">
            <Network className="h-3.5 w-3.5 text-[#FF2A5F]" />
            <span className="font-semibold text-white">Dependency Blast Radius</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsLightboxOpen(true)}
              className="inline-flex items-center gap-1 cursor-pointer text-[10.5px] text-zinc-400 hover:text-white transition-colors"
              title="Open interactive full view"
            >
              <Maximize2 className="h-3 w-3" />
              <span>Full View</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSource(!showSource)}
              className="cursor-pointer text-[10.5px] text-zinc-400 hover:text-white transition-colors"
            >
              {showSource ? "Diagram" : "Source"}
            </button>
            <CopyButton text={rawChart} />
          </div>
        </div>

        <div className="flex-1 w-full p-3 overflow-auto flex items-center justify-center relative">
          {showSource ? (
            <pre className="w-full h-full p-2 font-mono text-[11px] text-zinc-300 overflow-auto select-text">
              <code>{rawChart}</code>
            </pre>
          ) : (
            <div
              onClick={() => setIsLightboxOpen(true)}
              title="Click to expand diagram in full view"
              className="w-full h-full flex items-center justify-center cursor-zoom-in group relative"
            >
              <div
                className="w-full h-full flex items-center justify-center [&_svg]:w-full [&_svg]:h-auto [&_svg]:max-h-[260px] [&_svg]:max-w-full [&_svg]:object-contain"
                dangerouslySetInnerHTML={{ __html: svgHtml }}
              />
              <div className="pointer-events-none absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity rounded-md border border-[#28192D] bg-[#140D18]/90 px-2 py-0.5 text-[10px] font-mono text-zinc-200 flex items-center gap-1">
                <Maximize2 className="h-2.5 w-2.5 text-[#FF2A5F]" />
                <span>Zoom</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {isLightboxOpen && svgHtml && (
        <MermaidLightboxModal
          svgHtml={svgHtml}
          onClose={() => setIsLightboxOpen(false)}
        />
      )}
    </>
  );
}

function MermaidLightboxModal({
  svgHtml,
  onClose,
}: {
  svgHtml: string;
  onClose: () => void;
}) {
  const [zoom, setZoom] = React.useState(1);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.25, 3));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.5));

  const handleDownloadSvg = () => {
    try {
      const blob = new Blob([svgHtml], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `graft-diagram-${Date.now()}.svg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 isolate z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-w-6xl w-full h-[88vh] flex flex-col bg-[#09060C] border border-[#28192D] rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#28192D] bg-[#140D18] select-none">
          <div className="flex items-center gap-2">
            <Network className="h-4 w-4 text-[#FF2A5F]" />
            <span className="text-xs sm:text-sm font-semibold text-white font-mono">
              Interactive Diagram View
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#0B0710] rounded-lg p-0.5 border border-[#28192D]">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 0.5}
                title="Zoom Out"
                className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-40 cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                title="Reset Zoom"
                className="px-2 text-[11px] font-mono text-zinc-300 hover:text-white cursor-pointer"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 3}
                title="Zoom In"
                className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-40 cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadSvg}
              title="Download SVG"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono text-zinc-200 border border-[#28192D] bg-[#0B0710] hover:border-[#FF2A5F]/50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[#FF2A5F]" />
              <span className="hidden sm:inline">Download SVG</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Close (Esc)"
              className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6 flex items-center justify-center bg-[#09060C]">
          <div
            style={{
              width: `${zoom * 100}%`,
              maxWidth: zoom === 1 ? "100%" : "none",
            }}
            className={`w-full flex justify-center items-center [&_svg]:!w-full [&_svg]:!max-w-full [&_svg]:h-auto transition-all duration-150 ${
              zoom === 1 ? "[&_svg]:max-h-[72vh]" : "[&_svg]:max-h-none"
            }`}
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        </div>
      </div>
    </div>
  );
}
