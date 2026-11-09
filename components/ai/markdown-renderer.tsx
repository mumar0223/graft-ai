"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { Check, Copy, Terminal } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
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
              return <MermaidBlock chart={rawCode} />;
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
      className="cursor-pointer inline-flex items-center gap-1 hover:text-white transition-colors"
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

function MermaidBlock({ chart }: { chart: string }) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [svg, setSvg] = React.useState<string | null>(null);

  React.useEffect(() => {
    let isMounted = true;
    import("mermaid").then((m) => {
      m.default.initialize({
        startOnLoad: false,
        theme: "dark",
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

      const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`;
      m.default
        .render(id, chart)
        .then(({ svg: renderedSvg }) => {
          if (isMounted) setSvg(renderedSvg);
        })
        .catch(() => {
          if (isMounted) setSvg(null);
        });
    });

    return () => {
      isMounted = false;
    };
  }, [chart]);

  if (!svg) {
    return (
      <div className="my-3 rounded-xl border border-[#28192D] bg-[#0E0812] p-4 text-xs font-mono text-zinc-400">
        <pre className="overflow-x-auto">{chart}</pre>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="my-3 rounded-xl border border-[#28192D] bg-[#0E0812] p-4 overflow-x-auto flex justify-center"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
