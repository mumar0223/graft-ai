"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { Check, Copy, Terminal, Network, Loader2, AlertTriangle } from "lucide-react";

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
          primaryColor: "#FF2A5F",
          primaryTextColor: "#F8FAFC",
          primaryBorderColor: "#FF2A5F",
          lineColor: "#F43F5E",
          secondaryColor: "#140D18",
          tertiaryColor: "#09060C",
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
      "[id^='dmermaid'], [id^='dm_'], .error-icon, .mermaid-error"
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
    <div className="w-full text-zinc-200 text-xs sm:text-[13px] leading-relaxed font-sans space-y-3 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          pre({ children }: any) {
            return <>{children}</>;
          },
          code({ node, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || "");
            const language = match ? match[1] : "";
            const rawCode = String(children).replace(/\n$/, "");
            const isInline = !match && !rawCode.includes("\n");

            if (isInline) {
              return (
                <code className="rounded bg-[#1A0E1B] border border-[#28192D] px-1.5 py-0.5 font-mono text-[11.5px] text-[#FF2A5F]">
                  {children}
                </code>
              );
            }

            if (language === "mermaid") {
              return <MermaidBlock chart={rawCode} isStreaming={isStreaming} />;
            }

            return (
              <div className="my-3 rounded-xl border border-[#28192D] bg-[#0E0812] overflow-hidden text-xs">
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#28192D] bg-[#140D18] text-[11px] text-zinc-400 font-mono">
                  <div className="flex items-center gap-1.5">
                    <Terminal className="h-3 w-3 text-[#FF2A5F]" />
                    <span>{language || "code"}</span>
                  </div>
                  <CopyButton text={rawCode} />
                </div>
                <pre className="p-3.5 overflow-x-auto font-mono text-[11.5px] leading-relaxed text-zinc-300">
                  <code>{children}</code>
                </pre>
              </div>
            );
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
        }}
      >
        {content}
      </ReactMarkdown>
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
      className="cursor-pointer inline-flex items-center gap-1 text-zinc-400 hover:text-white transition-colors"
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

  React.useEffect(() => {
    const cached = mermaidCache.get(rawChart);
    if (cached) {
      setSvgHtml(cached);
      setHasSyntaxError(false);
      return;
    }

    let isMounted = true;
    const timer = setTimeout(async () => {
      try {
        const mermaid = await getMermaid();
        
        // Pre-validate diagram syntax if parse is supported
        if (typeof mermaid.parse === "function") {
          const isValid = await mermaid.parse(rawChart, { suppressErrors: true });
          if (!isValid) {
            cleanMermaidDomErrors();
            return;
          }
        }

        const renderId = `m_${Math.random().toString(36).substring(2, 9)}_${Date.now()}`;
        const { svg } = await mermaid.render(renderId, rawChart);
        cleanMermaidDomErrors();

        const cleanedSvg = svg.replace(/max-width:\s*[\d.]+px;?/gi, "");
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
    <div className="my-3 h-[320px] w-full rounded-xl border border-[#28192D] bg-[#0E0812] overflow-hidden flex flex-col shadow-sm">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#28192D] bg-[#140D18] text-[11px] text-zinc-400 font-mono shrink-0 select-none">
        <div className="flex items-center gap-1.5 text-zinc-300">
          <Network className="h-3.5 w-3.5 text-[#FF2A5F]" />
          <span className="font-semibold text-white">Dependency Blast Radius</span>
        </div>
        <div className="flex items-center gap-2">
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

      <div className="flex-1 w-full p-3 overflow-auto flex items-center justify-center">
        {showSource ? (
          <pre className="w-full h-full p-2 font-mono text-[11px] text-zinc-300 overflow-auto">
            <code>{rawChart}</code>
          </pre>
        ) : (
          <div
            className="w-full h-full flex items-center justify-center [&_svg]:max-h-[250px] [&_svg]:w-auto [&_svg]:max-w-full"
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        )}
      </div>
    </div>
  );
}
