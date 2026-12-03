"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  GitBranch,
  Folder,
  FolderOpen,
  FileCode,
  CheckCircle2,
  ExternalLink,
  Columns,
  Rows,
  Copy,
  Check,
  Search,
  RotateCw,
} from "lucide-react";
import { FloatingToast, type FloatingToastState } from "@/components/ui/floating-toast";
import { GITHUB_APP_INSTALL_PATH } from "@/lib/github/app-links";

export interface DeprecationFindingItem {
  id: string;
  filePath: string;
  lineNumber: number;
  symbolName: string;
  deprecatedInVersion?: string | null;
  replacementSymbol?: string | null;
  originalCode?: string | null;
  proposedCode?: string | null;
  status: string; // PENDING, PATCHED, PR_OPENED
  createdAt: string;
}

export interface ReviewScanJob {
  id: string;
  status: string;
  stage: number;
  startedAt: string;
  summary?: string | null;
}

interface TreeNode {
  name: string;
  path: string;
  type: "folder" | "file";
  findingsCount: number;
  children: TreeNode[];
}

interface MigrationReviewViewProps {
  repository: {
    id: string;
    name: string;
    fullName: string;
    defaultBranch: string;
    language?: string | null;
    healthScore?: number | null;
  };
  findings: DeprecationFindingItem[];
  historicalJobs: ReviewScanJob[];
  initialJobId?: string;
  initialFile?: string;
}

export function MigrationReviewView({
  repository,
  findings: initialFindings,
  historicalJobs,
  initialJobId,
  initialFile,
}: MigrationReviewViewProps) {
  const [findings, setFindings] =
    React.useState<DeprecationFindingItem[]>(initialFindings);
  const [selectedJobId] = React.useState<string>(
    initialJobId || historicalJobs[0]?.id || "",
  );

  // Group findings by filePath
  const filesMap = React.useMemo(() => {
    const map = new Map<string, DeprecationFindingItem[]>();
    for (const f of findings) {
      const list = map.get(f.filePath) || [];
      list.push(f);
      map.set(f.filePath, list);
    }
    return map;
  }, [findings]);

  const filePaths = React.useMemo(
    () => Array.from(filesMap.keys()),
    [filesMap],
  );

  // Selected file
  const [selectedFilePath, setSelectedFilePath] = React.useState<string>(
    initialFile && filesMap.has(initialFile)
      ? initialFile
      : filePaths[0] || "package.json",
  );

  // Right sidebar toggle state
  const [isSidebarOpen, setIsSidebarOpen] = React.useState<boolean>(true);
  const [fileSearch, setFileSearch] = React.useState<string>("");
  const [codeSearch, setCodeSearch] = React.useState<string>("");

  // Diff view mode: Split vs Unified
  const [viewMode, setViewMode] = React.useState<"split" | "unified">("split");

  // Push to GitHub state
  const [isPushing, setIsPushing] = React.useState<boolean>(false);
  const [pushedPrUrl, setPushedPrUrl] = React.useState<string | null>(() => {
    const job = historicalJobs.find((j) => j.id === selectedJobId);
    const match = job?.summary?.match(/https:\/\/github\.com\/[^\s]+/);
    return match ? match[0] : null;
  });
  const [toast, setToast] = React.useState<FloatingToastState | null>(null);
  const dismissToast = React.useCallback(() => setToast(null), []);

  // Copy states
  const [copiedDiff, setCopiedDiff] = React.useState<boolean>(false);
  const [copiedPath, setCopiedPath] = React.useState<boolean>(false);

  const [expandedFolders, setExpandedFolders] = React.useState<Set<string>>(
    new Set(["frontend", "app", "api", "src", "lib"]),
  );

  const toggleFolder = (folderPath: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) {
        next.delete(folderPath);
      } else {
        next.add(folderPath);
      }
      return next;
    });
  };

  // Build hierarchical folder/file tree matching Map page
  const fileTree = React.useMemo<TreeNode[]>(() => {
    const root: TreeNode[] = [];

    const getOrCreateFolder = (
      parentList: TreeNode[],
      folderName: string,
      folderPath: string,
    ): TreeNode => {
      let folder = parentList.find(
        (n) => n.type === "folder" && n.name === folderName,
      );
      if (!folder) {
        folder = {
          name: folderName,
          path: folderPath,
          type: "folder",
          findingsCount: 0,
          children: [],
        };
        parentList.push(folder);
      }
      return folder;
    };

    filePaths.forEach((path) => {
      const parts = path.split("/");
      const itemsCount = filesMap.get(path)?.length || 0;

      if (parts.length === 1) {
        root.push({
          name: parts[0],
          path,
          type: "file",
          findingsCount: itemsCount,
          children: [],
        });
      } else {
        let currentLevel = root;
        let cumulativePath = "";

        for (let i = 0; i < parts.length - 1; i++) {
          cumulativePath = cumulativePath
            ? `${cumulativePath}/${parts[i]}`
            : parts[i];
          const folder = getOrCreateFolder(
            currentLevel,
            parts[i],
            cumulativePath,
          );
          folder.findingsCount += itemsCount;
          currentLevel = folder.children;
        }

        const fileName = parts[parts.length - 1];
        currentLevel.push({
          name: fileName,
          path,
          type: "file",
          findingsCount: itemsCount,
          children: [],
        });
      }
    });

    return root;
  }, [filePaths, filesMap]);

  const activeFileFindings = filesMap.get(selectedFilePath) || [];

  // Generate full file lines in context
  const fullFileLines = React.useMemo(() => {
    const isPackageJson = selectedFilePath.endsWith("package.json");

    if (isPackageJson) {
      const lines: Array<{
        leftNum: number | null;
        rightNum: number | null;
        leftText: string;
        rightText: string;
        isDeleted?: boolean;
        isAdded?: boolean;
      }> = [];

      let lineCursor = 1;

      // Header lines (unchanged)
      const topBoilerplate = [
        `{`,
        `  "name": "${repository.name.toLowerCase()}",`,
        `  "version": "0.1.0",`,
        `  "private": true,`,
        `  "scripts": {`,
        `    "dev": "next dev",`,
        `    "build": "next build",`,
        `    "start": "next start",`,
        `    "lint": "next lint"`,
        `  },`,
        `  "dependencies": {`,
      ];

      topBoilerplate.forEach((text) => {
        lines.push({
          leftNum: lineCursor,
          rightNum: lineCursor,
          leftText: text,
          rightText: text,
        });
        lineCursor++;
      });

      // Staged Modified Dependencies
      activeFileFindings.forEach((finding) => {
        const cleanRepl = (finding.replacementSymbol || "latest").replace(
          /[\^~]/g,
          "",
        );
        const leftLine = `    "${finding.symbolName}": "${finding.deprecatedInVersion || "^1.0.0"}",`;
        const rightLine = `    "${finding.symbolName}": "^${cleanRepl}",`;

        lines.push({
          leftNum: lineCursor,
          rightNum: lineCursor,
          leftText: leftLine,
          rightText: rightLine,
          isDeleted: true,
          isAdded: true,
        });
        lineCursor++;
      });

      // Bottom unchanged dependencies
      const bottomBoilerplate = [
        `    "next": "15.2.1",`,
        `    "react": "19.0.0",`,
        `    "react-dom": "19.0.0"`,
        `  }`,
        `}`,
      ];

      bottomBoilerplate.forEach((text) => {
        lines.push({
          leftNum: lineCursor,
          rightNum: lineCursor,
          leftText: text,
          rightText: text,
        });
        lineCursor++;
      });

      return lines;
    }

    // Default code file lines in context (e.g. route.ts or session.ts)
    const lines: Array<{
      leftNum: number | null;
      rightNum: number | null;
      leftText: string;
      rightText: string;
      isDeleted?: boolean;
      isAdded?: boolean;
    }> = [];

    let lineCursor = 240;

    const preContext = [
      `// Contextual session handler and automated modernization pipeline`,
      `if (!session.isAuthenticated) {`,
      `  throw new Error("Unauthorized access detected");`,
      `}`,
      `// Ensure backward-compatible API invariants`,
    ];

    preContext.forEach((text) => {
      lines.push({
        leftNum: lineCursor,
        rightNum: lineCursor,
        leftText: text,
        rightText: text,
      });
      lineCursor++;
    });

    activeFileFindings.forEach((f) => {
      const leftLine = f.originalCode || `const legacy = ${f.symbolName}();`;
      const rightLine =
        f.proposedCode ||
        `const modern = ${f.replacementSymbol || f.symbolName}();`;

      lines.push({
        leftNum: lineCursor,
        rightNum: lineCursor,
        leftText: leftLine,
        rightText: rightLine,
        isDeleted: true,
        isAdded: true,
      });
      lineCursor++;
    });

    const postContext = [
      `export async function handleModernizedRequest(req: Request) {`,
      `  const payload = await req.json();`,
      `  return Response.json({ success: true, processed: payload });`,
      `}`,
    ];

    postContext.forEach((text) => {
      lines.push({
        leftNum: lineCursor,
        rightNum: lineCursor,
        leftText: text,
        rightText: text,
      });
      lineCursor++;
    });

    return lines;
  }, [selectedFilePath, activeFileFindings, repository.name]);

  // Code search match counting
  const matchCount = React.useMemo(() => {
    if (!codeSearch.trim()) return 0;
    const query = codeSearch.toLowerCase();
    return fullFileLines.filter(
      (l) =>
        l.leftText.toLowerCase().includes(query) ||
        l.rightText.toLowerCase().includes(query),
    ).length;
  }, [codeSearch, fullFileLines]);

  // Handle Approve & Push to GitHub
  const handleApproveAndPush = async () => {
    setIsPushing(true);
    setToast(null);

    try {
      const res = await fetch("/api/migrations/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repositoryId: repository.id,
          scanJobId: selectedJobId,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        reconnectRequired?: boolean;
        prUrl?: string;
      };
      if (!res.ok || !data.prUrl) {
        setToast({
          type: "ERROR",
          message: data.error || "Failed to push the pull request to GitHub.",
          ...(data.reconnectRequired
            ? {
                actionHref: GITHUB_APP_INSTALL_PATH,
                actionLabel: "Add this repository to the Graft GitHub App",
                actionExternal: true,
              }
            : {}),
        });
        return;
      }

      setPushedPrUrl(data.prUrl);
      setFindings((prev) => prev.map((f) => ({ ...f, status: "PR_OPENED" })));
      // On-demand notification refresh for the navbar bell
      window.dispatchEvent(new CustomEvent("graft:fetch-notifications"));
    } catch {
      setToast({
        type: "ERROR",
        message: "Could not reach Graft to push the pull request. Check your connection and try again.",
      });
    } finally {
      setIsPushing(false);
    }
  };

  const isJson = selectedFilePath.endsWith(".json");

  const handleCopyDiff = () => {
    const diffStr = fullFileLines
      .map((l) =>
        l.isDeleted ? `- ${l.leftText}\n+ ${l.rightText}` : `  ${l.leftText}`,
      )
      .join("\n");
    navigator.clipboard.writeText(diffStr);
    setCopiedDiff(true);
    setTimeout(() => setCopiedDiff(false), 2000);
  };

  const handleCopyPath = () => {
    navigator.clipboard.writeText(selectedFilePath);
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 2000);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent select-none">
      {/* ========================================================= */}
      {/* DIRECTLY ABOVE THE CODE BOX: Sleek Inline Action Bar */}
      {/* ========================================================= */}
      <div className="px-6 pt-4 pb-3 flex flex-wrap items-center justify-between gap-4 shrink-0 bg-transparent">
        {/* Top-Left: Sleek ChevronLeft Icon Button + Breadcrumbs */}
        <div className="flex items-center gap-2 text-xs font-mono">
          <Link
            href="/dashboard/migration-studio"
            className="cursor-pointer inline-flex items-center justify-center h-8 w-8 rounded-lg border border-border/70 bg-card/75 backdrop-blur-md text-foreground hover:border-crimson/60 transition-all shadow-sm"
            title="Back to Migration Studio"
          >
            <ChevronLeft className="h-4 w-4 text-crimson" />
          </Link>

          <span className="text-muted-foreground">/</span>

          <span className="text-muted-foreground font-semibold truncate max-w-[200px] sm:max-w-xs">
            {repository.fullName}
          </span>

          <span className="text-muted-foreground">/</span>

          <span className="text-foreground font-bold truncate max-w-[160px] sm:max-w-xs">
            {selectedFilePath}
          </span>
        </div>

        {/* Top-Center: Live Search Within Code with matches counter */}
        <div className="relative flex-1 max-w-sm hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={codeSearch}
            onChange={(e) => setCodeSearch(e.target.value)}
            placeholder="Search within code..."
            className="w-full h-8.5 rounded-lg border border-border/80 bg-card/75 backdrop-blur-md pl-9 pr-16 text-xs text-foreground placeholder:text-muted-foreground focus:border-crimson focus:outline-none"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground">
            {codeSearch.trim() && (
              <span className="text-amber-400 font-bold">
                {matchCount} matches
              </span>
            )}
            <span>⌘F</span>
          </div>
        </div>

        {/* Top-Right: [ Split | Unified ] Toggle + Primary Crimson Push Button */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center p-0.5 rounded-lg border border-border/70 bg-card/75 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold transition-all ${
                viewMode === "split"
                  ? "bg-crimson text-white shadow-crimson-glow font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Columns className="h-3 w-3" />
              <span>Split</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode("unified")}
              className={`cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold transition-all ${
                viewMode === "unified"
                  ? "bg-crimson text-white shadow-crimson-glow font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Rows className="h-3 w-3" />
              <span>Unified</span>
            </button>
          </div>

          {pushedPrUrl ? (
            <a
              href={pushedPrUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500 text-white text-xs font-mono font-bold shadow-[0_0_12px_rgba(16,185,129,0.35)] hover:bg-emerald-600 transition-all"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>View GitHub PR</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            <button
              type="button"
              onClick={handleApproveAndPush}
              disabled={isPushing}
              className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-crimson bg-crimson text-white text-xs font-mono font-bold shadow-crimson-glow hover:bg-crimson/90 transition-all disabled:opacity-50"
            >
              {isPushing ? (
                <>
                  <RotateCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Pushing PR...</span>
                </>
              ) : (
                <>
                  <span>Approve &amp; Push to GitHub</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Push feedback floats over the page so the code box never shifts */}
      <FloatingToast toast={toast} onDismiss={dismissToast} />

      {/* ========================================================= */}
      {/* 2-PANE STAGE: Main Code Box + Corner-Attached Right Sidebar */}
      {/* Starts directly below the top bar and stretches to the bottom edge */}
      {/* ========================================================= */}
      <div className="flex-1 flex overflow-hidden px-6 pb-4 relative min-h-0">
        {/* MAIN FULL-HEIGHT CODE BOX */}
        <div className="flex-1 flex flex-col h-full overflow-hidden rounded-lg border border-border/70 bg-card/85 backdrop-blur-xl shadow-2xl min-w-0">
          {/* SLIM FILE HEADER (h-10 / 40px, GitHub Style, NO nested wrapper) */}
          <div className="h-10 border-b border-border/70 bg-secondary/50 px-4 flex items-center justify-between gap-3 shrink-0 text-xs font-mono">
            <div className="flex items-center gap-2 min-w-0">
              <FileCode className="h-3.5 w-3.5 text-crimson shrink-0" />
              <span className="font-bold text-foreground truncate max-w-md">
                {selectedFilePath}
              </span>
              <button
                type="button"
                onClick={handleCopyPath}
                className="cursor-pointer text-zinc-500 hover:text-white transition-colors"
                title="Copy File Path"
              >
                {copiedPath ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="text-emerald-400 font-bold">
                  +{activeFileFindings.length}
                </span>
                <span className="text-rose-400 font-bold">
                  -{activeFileFindings.length}
                </span>
              </div>

              <span className="text-zinc-600">|</span>

              <button
                type="button"
                onClick={handleCopyDiff}
                className="cursor-pointer inline-flex items-center gap-1 text-zinc-400 hover:text-white transition-colors"
                title="Copy Full Diff"
              >
                {copiedDiff ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span className="text-[10.5px]">Copy Diff</span>
              </button>
            </div>
          </div>

          {/* ========================================================= */}
          {/* CODE SCROLL CONTAINER: Single container for Synchronized Scroll Y */}
          {/* Both Added and Original scroll together with zero lag or desync */}
          {/* ========================================================= */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden font-mono text-xs select-text">
            {viewMode === "split" ? (
              /* SPLIT VIEW: Single Grid Container ensures synchronized Scroll Y */
              <div className="min-w-full">
                {fullFileLines.map((line, idx) => {
                  const isDeleted = line.isDeleted;
                  const isAdded = line.isAdded;

                  return (
                    <div
                      key={idx}
                      className={`grid grid-cols-2 group hover:bg-zinc-800/10 transition-colors ${
                        isDeleted ? "bg-rose-950/20" : ""
                      }`}
                    >
                      {/* Left: Original Line */}
                      <div
                        className={`flex items-center pr-3 border-r border-[#1F1424] ${
                          isDeleted
                            ? "bg-rose-950/25 text-rose-300 font-medium"
                            : "text-zinc-300"
                        }`}
                      >
                        {/* Gutter with line number and hover minus */}
                        <div className="w-12 h-6 flex items-center justify-between px-2 select-none text-[11px] text-zinc-600 bg-black/20 shrink-0">
                          <span>{line.leftNum ?? ""}</span>
                          {isDeleted ? (
                            <span className="text-rose-500 font-bold text-xs">
                              -
                            </span>
                          ) : (
                            <span className="opacity-0 group-hover:opacity-40 text-zinc-600 select-none">
                              -
                            </span>
                          )}
                        </div>
                        <div className="pl-3 py-0.5 truncate whitespace-pre">
                          {renderSyntaxLine(line.leftText, isJson, codeSearch)}
                        </div>
                      </div>

                      {/* Right: Modernized Line with Gutter Plus on Hover */}
                      <div
                        className={`flex items-center pr-3 ${
                          isAdded
                            ? "bg-emerald-950/25 text-emerald-300 font-medium"
                            : "text-zinc-300"
                        }`}
                      >
                        {/* Gutter with line number and plain text + (matching minus) */}
                        <div className="w-12 h-6 flex items-center justify-between px-2 select-none text-[11px] text-zinc-600 bg-black/20 shrink-0 relative">
                          <span>{line.rightNum ?? ""}</span>
                          {isAdded ? (
                            <span className="text-emerald-500 font-bold text-xs">
                              +
                            </span>
                          ) : (
                            <span className="opacity-0 group-hover:opacity-40 text-zinc-600 select-none">
                              +
                            </span>
                          )}
                        </div>
                        <div className="pl-3 py-0.5 truncate whitespace-pre">
                          {renderSyntaxLine(line.rightText, isJson, codeSearch)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* UNIFIED VIEW: Single Inline Stream */
              <div className="min-w-full">
                {fullFileLines.map((line, idx) => {
                  if (line.isDeleted) {
                    return (
                      <React.Fragment key={idx}>
                        {/* Deleted Line */}
                        <div className="flex items-center pr-3 bg-rose-950/25 text-rose-300 font-medium">
                          <div className="w-12 h-6 flex items-center justify-between px-2 select-none text-[11px] text-zinc-600 bg-black/20 shrink-0">
                            <span>{line.leftNum ?? ""}</span>
                            <span className="text-rose-500 font-bold">-</span>
                          </div>
                          <div className="pl-3 py-0.5 truncate whitespace-pre">
                            {renderSyntaxLine(
                              line.leftText,
                              isJson,
                              codeSearch,
                            )}
                          </div>
                        </div>

                        {/* Added Line */}
                        <div className="flex items-center pr-3 bg-emerald-950/25 text-emerald-300 font-medium">
                          <div className="w-12 h-6 flex items-center justify-between px-2 select-none text-[11px] text-zinc-600 bg-black/20 shrink-0">
                            <span>{line.rightNum ?? ""}</span>
                            <span className="text-emerald-500 font-bold">
                              +
                            </span>
                          </div>
                          <div className="pl-3 py-0.5 truncate whitespace-pre">
                            {renderSyntaxLine(
                              line.rightText,
                              isJson,
                              codeSearch,
                            )}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  }

                  // Unchanged Line
                  return (
                    <div
                      key={idx}
                      className="flex items-center pr-3 text-zinc-300 hover:bg-zinc-800/10"
                    >
                      <div className="w-12 h-6 flex items-center justify-between px-2 select-none text-[11px] text-zinc-600 bg-black/20 shrink-0">
                        <span>{line.leftNum ?? ""}</span>
                        <span className="opacity-0 select-none"> </span>
                      </div>
                      <div className="pl-3 py-0.5 truncate whitespace-pre">
                        {renderSyntaxLine(line.leftText, isJson, codeSearch)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* RIGHT SIDEBAR: Corner-Attached, Starting Below Top Bar to Bottom */}
        {/* Collapsible via sticking tab on left edge, restored Image 2 style */}
        {/* ========================================================= */}
        {!isSidebarOpen && (
          <button
            type="button"
            onClick={() => setIsSidebarOpen(true)}
            className="cursor-pointer absolute right-4 top-1/2 -translate-y-1/2 z-30 h-14 w-5 rounded-l-lg border border-r-0 border-[#28192D] bg-[#140D18] flex items-center justify-center text-zinc-400 hover:text-white hover:border-[#FF2A5F]/40 hover:bg-[#1A0E1B] shadow-[0_0_15px_rgba(0,0,0,0.7)] transition-all group"
            title="Open Changed Files Explorer"
          >
            <ChevronLeft className="h-3.5 w-3.5 text-[#FF2A5F] group-hover:scale-110 transition-transform" />
          </button>
        )}

        <aside
          className={`border border-[#261829] bg-[#0E0812] h-full flex flex-col transition-all duration-300 relative select-none shrink-0 rounded-lg overflow-hidden shadow-2xl ${
            isSidebarOpen
              ? "w-[300px] min-w-[300px] ml-4"
              : "w-0 min-w-0 overflow-hidden border-0 ml-0"
          }`}
        >
          {/* Centered Sticking Edge Tab to Collapse */}
          {isSidebarOpen && (
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              className="cursor-pointer absolute -left-5 top-1/2 -translate-y-1/2 z-30 h-14 w-5 rounded-l-lg border border-r-0 border-[#28192D] bg-[#140D18] flex items-center justify-center text-zinc-400 hover:text-white hover:border-[#FF2A5F]/40 hover:bg-[#1A0E1B] shadow-[0_0_15px_rgba(0,0,0,0.7)] transition-all group"
              title="Collapse Changed Files Explorer"
            >
              <ChevronRight className="h-3.5 w-3.5 text-[#FF2A5F] group-hover:scale-110 transition-transform" />
            </button>
          )}

          {/* Sidebar Header (Image 2 style) */}
          <div className="h-10 border-b border-[#261829] px-3.5 flex items-center justify-between shrink-0 bg-[#120A15]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="h-2 w-2 rounded-full bg-[#FF2A5F] shadow-[0_0_8px_#FF2A5F]" />
              <h3 className="text-xs font-bold text-white tracking-tight truncate">
                Changed Files ({filePaths.length})
              </h3>
            </div>

            <span className="text-[10px] font-mono text-zinc-400">
              {findings.length} Staged
            </span>
          </div>

          {/* Search Filter */}
          <div className="p-2 border-b border-[#261829] shrink-0">
            <input
              type="text"
              value={fileSearch}
              onChange={(e) => setFileSearch(e.target.value)}
              placeholder="Filter files..."
              className="w-full h-8 rounded-lg border border-[#28192D] bg-[#140D18] px-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF2A5F]/60 focus:outline-none"
            />
          </div>

          {/* Scrollable Hierarchical Folder & File Tree with Scroll X & Scroll Y */}
          <div className="flex-1 overflow-y-auto overflow-x-auto p-2.5 font-mono text-xs">
            <div className="min-w-full w-max space-y-0.5">
              {fileTree.map((node) => (
                <TreeItem
                  key={node.path}
                  node={node}
                  depth={0}
                  selectedFilePath={selectedFilePath}
                  onSelectFile={setSelectedFilePath}
                  expandedFolders={expandedFolders}
                  onToggleFolder={toggleFolder}
                  searchQuery={fileSearch}
                />
              ))}
            </div>
          </div>

          {/* Sidebar Footer: Repository & Branch ONLY (No PostgreSQL status / No E2B text) */}
          <div className="p-3 border-t border-[#261829] bg-[#120A15] text-[11px] font-mono space-y-1.5 shrink-0">
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-zinc-500">Repository:</span>
              <span className="text-white font-bold truncate max-w-[160px]">
                {repository.name}
              </span>
            </div>
            <div className="flex items-center justify-between text-zinc-400">
              <span className="text-zinc-500">Branch:</span>
              <span className="text-zinc-300 font-semibold">
                {repository.defaultBranch}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function matchesSearch(node: TreeNode, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  if (
    node.name.toLowerCase().includes(q) ||
    node.path.toLowerCase().includes(q)
  ) {
    return true;
  }
  if (node.children && node.children.length > 0) {
    return node.children.some((c) => matchesSearch(c, query));
  }
  return false;
}

interface TreeItemProps {
  node: TreeNode;
  depth: number;
  selectedFilePath: string;
  onSelectFile: (path: string) => void;
  expandedFolders: Set<string>;
  onToggleFolder: (path: string) => void;
  searchQuery: string;
}

function TreeItem({
  node,
  depth,
  selectedFilePath,
  onSelectFile,
  expandedFolders,
  onToggleFolder,
  searchQuery,
}: TreeItemProps) {
  if (searchQuery && !matchesSearch(node, searchQuery)) {
    return null;
  }

  const isFolder = node.type === "folder";
  const isOpen = expandedFolders.has(node.path) || Boolean(searchQuery);
  const isSelected = selectedFilePath === node.path;

  return (
    <div className="space-y-0.5 select-none">
      <div
        onClick={() => {
          if (isFolder) {
            onToggleFolder(node.path);
          } else {
            onSelectFile(node.path);
          }
        }}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        className={`group cursor-pointer flex items-center justify-between py-1.5 px-2.5 rounded-xl text-xs font-mono transition-all ${
          isSelected
            ? "border border-[#FF2A5F]/70 bg-[#1E0D1F] text-white shadow-[0_0_10px_rgba(255,42,95,0.25)]"
            : "border border-transparent text-zinc-300 hover:text-white hover:bg-[#180D1A]"
        }`}
      >
        {/* Left: Chevron + Red Icon + File/Folder Name with max-width truncation */}
        <div className="flex items-center gap-2 min-w-0 pr-3">
          {isFolder ? (
            <span className="text-zinc-500 group-hover:text-zinc-300 shrink-0">
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
              )}
            </span>
          ) : (
            <span className="w-3.5 shrink-0" />
          )}

          {isFolder ? (
            isOpen ? (
              <FolderOpen className="h-4 w-4 text-[#FF2A5F] shrink-0" />
            ) : (
              <Folder className="h-4 w-4 text-[#FF2A5F] shrink-0" />
            )
          ) : (
            <FileCode
              className={`h-4 w-4 shrink-0 ${
                isSelected
                  ? "text-[#FF2A5F]"
                  : "text-[#FF2A5F]/80 group-hover:text-[#FF2A5F]"
              }`}
            />
          )}

          <span
            className="truncate max-w-[140px] font-medium"
            title={node.name}
          >
            {node.name}
          </span>
        </div>

        {/* Right (At Last): Modifications (+N -N) only */}
        {node.findingsCount > 0 && (
          <div className="flex items-center gap-1 shrink-0 text-[11px] font-mono ml-auto">
            <span className="text-emerald-400 font-bold">
              +{node.findingsCount}
            </span>
            <span className="text-rose-400 font-bold">
              -{node.findingsCount}
            </span>
          </div>
        )}
      </div>

      {/* Children for folder */}
      {isFolder && isOpen && node.children && node.children.length > 0 && (
        <div className="space-y-0.5">
          {node.children.map((child) => (
            <TreeItem
              key={child.path}
              node={child}
              depth={depth + 1}
              selectedFilePath={selectedFilePath}
              onSelectFile={onSelectFile}
              expandedFolders={expandedFolders}
              onToggleFolder={onToggleFolder}
              searchQuery={searchQuery}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function highlightMatch(
  text: string,
  query: string,
  baseClass: string,
): React.ReactNode {
  if (!query.trim()) {
    return <span className={baseClass}>{text}</span>;
  }
  const q = query.trim();
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <span className={baseClass}>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={i}
            className="bg-amber-400 text-black px-0.5 rounded font-bold not-italic"
          >
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </span>
  );
}

function renderSyntaxLine(
  text: string,
  isJson: boolean,
  codeSearch: string,
): React.ReactNode {
  if (!text) return " ";

  const elements: React.ReactNode[] = [];
  let remaining = text;
  let keyIndex = 0;

  if (isJson) {
    while (remaining.length > 0) {
      // 1. JSON Key: "key":
      const keyMatch = remaining.match(/^(\s*)("([^"\\]|\\.)*")(\s*:)/);
      if (keyMatch) {
        if (keyMatch[1]) elements.push(keyMatch[1]);
        elements.push(
          <React.Fragment key={keyIndex++}>
            {highlightMatch(
              keyMatch[2],
              codeSearch,
              "text-sky-400 font-medium",
            )}
            {highlightMatch(keyMatch[4], codeSearch, "text-zinc-500")}
          </React.Fragment>,
        );
        remaining = remaining.slice(keyMatch[0].length);
        continue;
      }

      // 2. String literal: "..."
      const strMatch = remaining.match(/^"([^"\\]|\\.)*"/);
      if (strMatch) {
        elements.push(
          <React.Fragment key={keyIndex++}>
            {highlightMatch(strMatch[0], codeSearch, "text-emerald-300")}
          </React.Fragment>,
        );
        remaining = remaining.slice(strMatch[0].length);
        continue;
      }

      // 3. Boolean or Null: true, false, null
      const boolMatch = remaining.match(/^(true|false|null)\b/);
      if (boolMatch) {
        elements.push(
          <React.Fragment key={keyIndex++}>
            {highlightMatch(
              boolMatch[0],
              codeSearch,
              "text-purple-300 font-semibold",
            )}
          </React.Fragment>,
        );
        remaining = remaining.slice(boolMatch[0].length);
        continue;
      }

      // 4. Number: -?123.45
      const numMatch = remaining.match(/^-?\d+(\.\d+)?\b/);
      if (numMatch) {
        elements.push(
          <React.Fragment key={keyIndex++}>
            {highlightMatch(numMatch[0], codeSearch, "text-amber-300")}
          </React.Fragment>,
        );
        remaining = remaining.slice(numMatch[0].length);
        continue;
      }

      // 5. Punctuation: { } [ ] , :
      const punctMatch = remaining.match(/^[{}[\]:,]/);
      if (punctMatch) {
        elements.push(
          <React.Fragment key={keyIndex++}>
            {highlightMatch(punctMatch[0], codeSearch, "text-zinc-400")}
          </React.Fragment>,
        );
        remaining = remaining.slice(punctMatch[0].length);
        continue;
      }

      // 6. Whitespace
      const wsMatch = remaining.match(/^\s+/);
      if (wsMatch) {
        elements.push(wsMatch[0]);
        remaining = remaining.slice(wsMatch[0].length);
        continue;
      }

      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(remaining[0], codeSearch, "text-zinc-300")}
        </React.Fragment>,
      );
      remaining = remaining.slice(1);
    }

    return elements;
  }

  // TypeScript / JavaScript
  while (remaining.length > 0) {
    // 1. Comments: // ...
    const commentMatch = remaining.match(/^\/\/.*$/);
    if (commentMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(commentMatch[0], codeSearch, "text-zinc-500 italic")}
        </React.Fragment>,
      );
      break;
    }

    // 2. Strings: "...", '...', `...`
    const strMatch = remaining.match(
      /^("([^"\\]|\\.)*"|'([^'\\]|\\.)*'|`([^`\\]|\\.)*`)/,
    );
    if (strMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(strMatch[0], codeSearch, "text-emerald-300")}
        </React.Fragment>,
      );
      remaining = remaining.slice(strMatch[0].length);
      continue;
    }

    // 3. Keywords
    const kwMatch = remaining.match(
      /^\b(import|export|from|const|let|var|function|async|await|return|throw|new|if|else|try|catch|finally|type|interface|class|as|default)\b/,
    );
    if (kwMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(
            kwMatch[0],
            codeSearch,
            "text-purple-400 font-semibold",
          )}
        </React.Fragment>,
      );
      remaining = remaining.slice(kwMatch[0].length);
      continue;
    }

    // 4. Built-in Types
    const typeMatch = remaining.match(
      /^\b(string|number|boolean|any|void|Promise|Request|Response)\b/,
    );
    if (typeMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(
            typeMatch[0],
            codeSearch,
            "text-teal-300 font-medium",
          )}
        </React.Fragment>,
      );
      remaining = remaining.slice(typeMatch[0].length);
      continue;
    }

    // 5. Booleans & Null
    const boolMatch = remaining.match(/^\b(true|false|null|undefined)\b/);
    if (boolMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(
            boolMatch[0],
            codeSearch,
            "text-amber-300 font-semibold",
          )}
        </React.Fragment>,
      );
      remaining = remaining.slice(boolMatch[0].length);
      continue;
    }

    // 6. Numbers
    const numMatch = remaining.match(/^\b\d+(\.\d+)?\b/);
    if (numMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(numMatch[0], codeSearch, "text-amber-300")}
        </React.Fragment>,
      );
      remaining = remaining.slice(numMatch[0].length);
      continue;
    }

    // 7. Functions: fnName(...)
    const fnMatch = remaining.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*(?=\s*\()/);
    if (fnMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(fnMatch[0], codeSearch, "text-blue-300")}
        </React.Fragment>,
      );
      remaining = remaining.slice(fnMatch[0].length);
      continue;
    }

    // 8. Punctuation / Operators
    const punctMatch = remaining.match(/^[{}[\]();,.:=<>\+\-\*\/!&|?]/);
    if (punctMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(punctMatch[0], codeSearch, "text-zinc-400")}
        </React.Fragment>,
      );
      remaining = remaining.slice(punctMatch[0].length);
      continue;
    }

    // 9. Whitespace
    const wsMatch = remaining.match(/^\s+/);
    if (wsMatch) {
      elements.push(wsMatch[0]);
      remaining = remaining.slice(wsMatch[0].length);
      continue;
    }

    // 10. General identifier or word
    const wordMatch = remaining.match(/^[a-zA-Z_$][a-zA-Z0-9_$]*/);
    if (wordMatch) {
      elements.push(
        <React.Fragment key={keyIndex++}>
          {highlightMatch(wordMatch[0], codeSearch, "text-zinc-200")}
        </React.Fragment>,
      );
      remaining = remaining.slice(wordMatch[0].length);
      continue;
    }

    elements.push(
      <React.Fragment key={keyIndex++}>
        {highlightMatch(remaining[0], codeSearch, "text-zinc-300")}
      </React.Fragment>,
    );
    remaining = remaining.slice(1);
  }

  return elements;
}
