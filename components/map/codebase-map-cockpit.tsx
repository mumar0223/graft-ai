"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FolderGit2,
  GitBranch,
  FileCode,
  Network,
  ArrowRight,
  Search,
} from "lucide-react";
import { CodebaseFileTree, type FileNodeItem } from "./codebase-file-tree";
import {
  ArchitectureNodeGraph,
  type GraphNode,
  type GraphEdge,
} from "./architecture-node-graph";
import { AiChatSidebar } from "../ai/ai-chat-sidebar";
import { GraphCanvasSkeleton, FileTreeSkeleton } from "./map-skeletons";

export interface RepositoryOption {
  id: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language?: string | null;
  healthScore?: number | null;
  outdatedDepsCount?: number | null;
  deprecatedApisCount?: number | null;
  verifiedFixedCount?: number | null;
  lastScanAt?: string | null;
  /** Whether this repository's sweeps are on, and how they are triggered ("webhook" = On Push). */
  scanEnabled?: boolean;
  scanFrequency?: string | null;
  architectureGraph?: { nodes: GraphNode[]; edges: GraphEdge[] } | null;
  fileTree?: FileNodeItem[] | null;
}

/** Real sweep state for a repository, from its saved schedule. */
function describeSweepState(repo: RepositoryOption | null | undefined): {
  label: string;
  active: boolean;
} {
  if (!repo || repo.scanEnabled === false) return { label: "Paused", active: false };
  if (repo.scanFrequency === "webhook") return { label: "On every push", active: true };
  return { label: "Scheduled", active: true };
}

interface CodebaseMapCockpitProps {
  repositories: RepositoryOption[];
  initialRepoId?: string | null;
  initialChatId?: string | null;
  initialMapData?: {
    graph: { nodes: GraphNode[]; edges: GraphEdge[] };
    fileTree: FileNodeItem[];
  } | null;
}

export function CodebaseMapCockpit({
  repositories,
  initialRepoId = null,
  initialChatId = null,
  initialMapData = null,
}: CodebaseMapCockpitProps) {
  const router = useRouter();

  // Active repo ID controls whether we are in Phase 1 (list grid) or Phase 2 (full map canvas)
  const [activeRepoId, setActiveRepoId] = React.useState<string | null>(
    initialRepoId,
  );
  const [previewRepoId, setPreviewRepoId] = React.useState<string>(
    initialRepoId || repositories[0]?.id || "",
  );
  // The server's ?chatId= applies to the first page load only. Navigation after that is
  // client-side, so the prop goes stale; clearing it makes every later repo open a new chat.
  const [sidebarInitialChatId, setSidebarInitialChatId] = React.useState<string | null>(initialChatId);

  const [activeTab, setActiveTab] = React.useState<"files" | "graph">("graph");
  const [isAiSidebarOpen, setIsAiSidebarOpen] = React.useState(true);
  const [fileSearch, setFileSearch] = React.useState("");
  const [selectedFilePath, setSelectedFilePath] = React.useState<string | null>(
    null,
  );
  const [reviewedFiles, setReviewedFiles] = React.useState<string[]>([]);
  const handleFileReview = React.useCallback((files: string[]) => {
    setReviewedFiles(files);
  }, []);
  const [searchRepoQuery, setSearchRepoQuery] = React.useState("");

  // Map data & Client cache
  const cacheRef = React.useRef<
    Map<
      string,
      {
        graph: { nodes: GraphNode[]; edges: GraphEdge[] };
        fileTree: FileNodeItem[];
      }
    >
  >(new Map());

  // Seed cache with SSR data if available
  if (initialRepoId && initialMapData && !cacheRef.current.has(initialRepoId)) {
    cacheRef.current.set(initialRepoId, initialMapData);
  }

  const [graphData, setGraphData] = React.useState<{
    nodes: GraphNode[];
    edges: GraphEdge[];
  } | null>(initialMapData?.graph || null);
  const [treeData, setTreeData] = React.useState<FileNodeItem[] | null>(
    initialMapData?.fileTree || null,
  );
  const [isLoadingMap, setIsLoadingMap] = React.useState(false);

  // Fetch or load from client cache whenever activeRepoId changes
  React.useEffect(() => {
    if (!activeRepoId) return;

    // 1. Check client cache first
    const cached = cacheRef.current.get(activeRepoId);
    if (cached) {
      setGraphData(cached.graph);
      setTreeData(cached.fileTree);
      setIsLoadingMap(false);
      return;
    }

    // 2. Fetch from database endpoint and cache
    let isSubscribed = true;
    setIsLoadingMap(true);

    fetch(`/api/repositories/${activeRepoId}/map`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load map data");
        return res.json();
      })
      .then((data) => {
        if (isSubscribed && data.graph && data.fileTree) {
          cacheRef.current.set(activeRepoId, {
            graph: data.graph,
            fileTree: data.fileTree,
          });
          setGraphData(data.graph);
          setTreeData(data.fileTree);
        }
      })
      .catch((err) => {
        console.warn("[MapCockpit] Map query error:", err);
      })
      .finally(() => {
        if (isSubscribed) setIsLoadingMap(false);
      });

    return () => {
      isSubscribed = false;
    };
  }, [activeRepoId]);

  // Keep state synced with URL search params without reload
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const repoFromUrl = params.get("repo");
    if (repoFromUrl && repoFromUrl !== activeRepoId) {
      setActiveRepoId(repoFromUrl);
      setPreviewRepoId(repoFromUrl);
    } else if (!repoFromUrl && activeRepoId !== null) {
      setActiveRepoId(null);
    }
  }, []);

  const handleOpenMap = (repoId: string) => {
    setSidebarInitialChatId(null);
    setActiveRepoId(repoId);
    setPreviewRepoId(repoId);
    if (typeof window !== "undefined") {
      if (!window.location.pathname.includes("/dashboard/codebase-map")) return;
      const url = new URL(window.location.href);
      url.searchParams.set("repo", repoId);
      // Opening a repository from the grid always starts a new chat.
      url.searchParams.delete("chatId");
      window.history.pushState(null, "", url.toString());
    }
  };

  const handleBackToRepos = () => {
    setSidebarInitialChatId(null);
    setActiveRepoId(null);
    if (typeof window !== "undefined") {
      if (!window.location.pathname.includes("/dashboard/codebase-map")) return;
      const url = new URL(window.location.href);
      url.searchParams.delete("repo");
      url.searchParams.delete("chatId");
      window.history.pushState(null, "", url.toString());
    }
  };

  const selectedRepo =
    repositories.find((r) => r.id === activeRepoId) ||
    repositories.find((r) => r.id === previewRepoId) ||
    repositories[0];

  const previewRepo =
    repositories.find((r) => r.id === previewRepoId) || repositories[0];

  // Filtered repositories for Phase 1
  const filteredRepos = repositories.filter(
    (r) =>
      r.name.toLowerCase().includes(searchRepoQuery.toLowerCase()) ||
      r.fullName.toLowerCase().includes(searchRepoQuery.toLowerCase()) ||
      (r.language &&
        r.language.toLowerCase().includes(searchRepoQuery.toLowerCase())),
  );

  // Filtered file tree
  const filteredTree = React.useMemo(() => {
    const sourceTree = treeData || [];
    if (!fileSearch) return sourceTree;
    const filter = (nodes: FileNodeItem[]): FileNodeItem[] => {
      return nodes
        .map((node) => {
          if (node.type === "file") {
            return node.name.toLowerCase().includes(fileSearch.toLowerCase())
              ? node
              : null;
          }
          const children = node.children ? filter(node.children) : [];
          if (
            children.length > 0 ||
            node.name.toLowerCase().includes(fileSearch.toLowerCase())
          ) {
            return { ...node, children };
          }
          return null;
        })
        .filter(Boolean) as FileNodeItem[];
    };
    return filter(sourceTree);
  }, [treeData, fileSearch]);

  // -------------------------------------------------------------
  // PHASE 1: CONNECTED REPOSITORIES INTELLIGENCE GRID (No ?repo=)
  // -------------------------------------------------------------
  if (!activeRepoId) {
    return (
      <div className="flex-1 flex flex-col h-full overflow-y-auto bg-transparent p-6 lg:p-8 space-y-6 select-none">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-crimson shadow-crimson-glow" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-crimson">
                Architecture Explorer
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground font-mono">
              Codebase Architecture Maps
            </h1>
            <p className="text-xs text-muted-foreground font-sans">
              Select a repository to explore its real-time AST dependency graph
              and activate the AI Archaeologist.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/connect"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border/70 bg-card/75 backdrop-blur-md text-xs font-semibold text-muted-foreground hover:text-foreground hover:border-crimson/50 transition-all shadow-sm"
            >
              <FolderGit2 className="h-4 w-4 text-crimson" />
              <span>Connect Another Repository</span>
            </Link>
          </div>
        </div>

        {/* 2-COLUMN VIEW: Left list, Right preview inspection card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1 items-start">
          {/* LEFT COLUMN: Search & Repositories List */}
          <div className="lg:col-span-7 space-y-4">
            {/* Search Input */}
            <div className="relative w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchRepoQuery}
                onChange={(e) => setSearchRepoQuery(e.target.value)}
                placeholder="Filter repositories by name, owner, or language..."
                className="w-full h-11 rounded-xl border border-border/80 bg-card/75 backdrop-blur-md pl-11 pr-4 text-xs text-foreground placeholder:text-muted-foreground focus:border-crimson focus:outline-none focus:ring-1 focus:ring-crimson transition-colors"
              />
            </div>

            {/* Repositories Cards List */}
            <div className="space-y-3">
              {filteredRepos.map((repo) => {
                const isHighlighted = previewRepoId === repo.id;

                return (
                  <div
                    key={repo.id}
                    onClick={() => setPreviewRepoId(repo.id)}
                    className={`group cursor-pointer rounded-2xl border p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 backdrop-blur-xl ${
                      isHighlighted
                        ? "border-crimson/60 bg-card/90 shadow-crimson-glow"
                        : "border-border/70 bg-card/75 hover:border-crimson/40 hover:bg-card/90"
                    }`}
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg border border-border/70 bg-secondary/60 flex items-center justify-center text-crimson">
                          <FolderGit2 className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-bold text-foreground group-hover:text-crimson transition-colors truncate font-mono">
                            {repo.fullName}
                          </h3>
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-mono">
                            <span className="flex items-center gap-1">
                              <GitBranch className="h-3 w-3 text-muted-foreground" />
                              {repo.defaultBranch}
                            </span>
                            <span>•</span>
                            <span>{repo.language || "—"}</span>
                          </div>
                        </div>
                      </div>

                      {/* Metrics Badges */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {repo.lastScanAt ? (
                          <>
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-border/60 bg-secondary/50 text-[10.5px] font-mono text-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-crimson" />
                              <span>
                                {repo.deprecatedApisCount ?? 0} Flagged
                              </span>
                            </span>

                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-border/60 bg-secondary/50 text-[10.5px] font-mono text-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              <span>{repo.verifiedFixedCount ?? 0} Fixed</span>
                            </span>

                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-border/60 bg-secondary/50 text-[10.5px] font-mono text-muted-foreground">
                              <span>
                                {repo.outdatedDepsCount ?? 0} Outdated
                              </span>
                            </span>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-border/60 bg-secondary/50 text-[10.5px] font-mono text-muted-foreground">
                            <span>Pending First AST Scan</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Health & Action */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0">
                      {repo.lastScanAt && repo.healthScore != null ? (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-mono font-bold">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                          <span>{repo.healthScore}% Health</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-border/60 bg-secondary/50 text-muted-foreground text-xs font-mono font-medium">
                          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
                          <span>Unscanned</span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenMap(repo.id);
                        }}
                        className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-crimson bg-crimson text-white text-xs font-bold shadow-crimson-glow hover:bg-crimson/90 transition-all"
                      >
                        <span>Explore Map</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: Rich Inspection Card of Highlighted Repo */}
          <div className="lg:col-span-5 sticky top-6">
            <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 shadow-2xl space-y-6">
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3 border-b border-border/60 pb-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-crimson">
                    Selected Repository
                  </span>
                  <h2 className="text-base font-extrabold text-foreground font-mono">
                    {previewRepo?.fullName}
                  </h2>
                  <p className="text-xs text-muted-foreground font-sans">
                    Default branch:{" "}
                    <span className="font-mono text-foreground">
                      {previewRepo?.defaultBranch}
                    </span>
                  </p>
                </div>

                {previewRepo?.lastScanAt && previewRepo?.healthScore != null ? (
                  <div className="px-3 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-mono font-bold">
                    {previewRepo.healthScore}%
                  </div>
                ) : (
                  <div className="px-3 py-1 rounded-full border border-border/60 bg-secondary/50 text-muted-foreground text-xs font-mono font-medium">
                    Unscanned
                  </div>
                )}
              </div>

              {/* 4 Stat Cards */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border/60 bg-secondary/50 p-3 space-y-1">
                  <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                    Flagged Deprecations
                  </span>
                  <p className="text-lg font-bold text-crimson font-mono">
                    {previewRepo?.lastScanAt
                      ? (previewRepo.deprecatedApisCount ?? 0)
                      : "—"}
                  </p>
                  <p className="text-[10.5px] text-muted-foreground">
                    AST syntax violations
                  </p>
                </div>

                <div className="rounded-xl border border-border/60 bg-secondary/50 p-3 space-y-1">
                  <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                    Verified Fixed
                  </span>
                  <p className="text-lg font-bold text-emerald-400 font-mono">
                    {previewRepo?.lastScanAt
                      ? (previewRepo.verifiedFixedCount ?? 0)
                      : "—"}
                  </p>
                  <p className="text-[10.5px] text-muted-foreground">
                    Patched or in a PR
                  </p>
                </div>

                <div className="rounded-xl border border-border/60 bg-secondary/50 p-3 space-y-1">
                  <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                    Outdated Deps
                  </span>
                  <p className="text-lg font-bold text-amber-400 font-mono">
                    {previewRepo?.lastScanAt
                      ? (previewRepo.outdatedDepsCount ?? 0)
                      : "—"}
                  </p>
                  <p className="text-[10.5px] text-muted-foreground">
                    Drifted versions
                  </p>
                </div>

                <div className="rounded-xl border border-border/60 bg-secondary/50 p-3 space-y-1">
                  <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                    Language Stack
                  </span>
                  <p className="text-lg font-bold text-foreground font-mono truncate">
                    {previewRepo?.language || "—"}
                  </p>
                  <p className="text-[10.5px] text-muted-foreground">
                    Primary language on GitHub
                  </p>
                </div>
              </div>

              {/* Architecture & Modernization Readiness Status */}
              <div className="space-y-2.5 rounded-xl border border-border/60 bg-secondary/50 p-3.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-muted-foreground">
                    AST Modernization Sweep:
                  </span>
                  <span
                    className={`font-semibold ${
                      describeSweepState(previewRepo).active ? "text-emerald-400" : "text-muted-foreground"
                    }`}
                  >
                    {describeSweepState(previewRepo).label}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-muted-foreground">
                    AI Archaeologist:
                  </span>
                  <span className="text-crimson font-semibold">
                    Vertex AI Grounded
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-muted-foreground">
                    Pull Requests:
                  </span>
                  <span className="text-foreground font-semibold">
                    Sandbox-verified before push
                  </span>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={() => handleOpenMap(previewRepo.id)}
                className="w-full cursor-pointer flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-crimson bg-crimson text-white text-xs font-extrabold shadow-crimson-glow hover:bg-crimson/90 transition-all"
              >
                <span>Explore Architecture Map &amp; AI Archaeologist</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // PHASE 2: FULL 3-PANE ARCHITECTURE MAP CANVAS (?repo=<id>)
  // -------------------------------------------------------------
  return (
    <div className="flex-1 flex h-full overflow-hidden bg-transparent">
      {/* CENTER STAGE: Direct Background Canvas, NO Card / NO Border */}
      <main className="flex-1 flex flex-col h-full overflow-hidden select-none min-w-0 relative">
        {/* Canvas Stage: Sits directly on background, full-width & full-height */}
        <div className="flex-1 w-full h-full relative overflow-hidden bg-transparent">
          {/* Top-Right Stacked Vertical Tabs: Top is Architecture, Bottom is Code Files */}
          <div className="absolute top-4 right-4 z-20 flex flex-col gap-1.5 p-1 rounded-xl border border-border/70 bg-card/90 backdrop-blur shadow-lg">
            <button
              type="button"
              onClick={() => setActiveTab("graph")}
              className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === "graph"
                  ? "bg-crimson text-white shadow-crimson-glow font-bold"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              <span>Architecture Graph</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("files")}
              className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === "files"
                  ? "bg-crimson text-white shadow-crimson-glow font-bold"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
              }`}
            >
              <FileCode className="h-3.5 w-3.5" />
              <span>Code Files</span>
            </button>
          </div>

          {/* TAB 1: ARCHITECTURE NODE GRAPH */}
          {activeTab === "graph" &&
            (isLoadingMap ? (
              <GraphCanvasSkeleton />
            ) : graphData ? (
              <ArchitectureNodeGraph
                nodes={graphData.nodes}
                edges={graphData.edges}
                reviewedFiles={reviewedFiles}
                onBack={handleBackToRepos}
                isSidebarOpen={isAiSidebarOpen}
                onSendToMigration={(node) => {
                  router.push(
                    `/dashboard/migration-studio/review?${activeRepoId ? `repo=${activeRepoId}&` : ""}file=${encodeURIComponent(node.path)}`,
                  );
                }}
              />
            ) : (
              <GraphCanvasSkeleton />
            ))}

          {/* TAB 2: CODE FILES EXPLORER */}
          {activeTab === "files" &&
            (isLoadingMap ? (
              <FileTreeSkeleton />
            ) : treeData ? (
              <CodebaseFileTree
                files={filteredTree}
                searchQuery={fileSearch}
                onSearchChange={setFileSearch}
                selectedFilePath={selectedFilePath}
                onSelectFile={(node) => setSelectedFilePath(node.path)}
                reviewedFiles={reviewedFiles}
                onBack={handleBackToRepos}
              />
            ) : (
              <FileTreeSkeleton />
            ))}
        </div>

        {/* DEDICATED REPOSITORY FOOTER (Overflow-Y enabled for smaller screens, no overlapping) */}
        <div className="min-h-11 max-h-24 overflow-y-auto border-t border-border/70 bg-card/90 backdrop-blur px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs font-mono shrink-0 select-none">
          {/* Left: Repository Identity */}
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="flex items-center gap-2">
              <FolderGit2 className="h-3.5 w-3.5 text-crimson shrink-0" />
              <span className="font-bold text-foreground truncate max-w-[220px] sm:max-w-md">
                {selectedRepo?.fullName}
              </span>
            </div>

            <span className="text-muted-foreground hidden xs:inline">•</span>

            <div className="flex items-center gap-1.5 text-muted-foreground">
              <GitBranch className="h-3 w-3 text-muted-foreground shrink-0" />
              <span>{selectedRepo?.defaultBranch || "main"}</span>
            </div>

            <span className="text-muted-foreground hidden sm:inline">•</span>

            <span className="text-muted-foreground hidden sm:inline">
              {selectedRepo?.language || "—"}
            </span>
          </div>

          {/* Right: Health Badge & Status */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {selectedRepo?.lastScanAt && selectedRepo?.healthScore != null ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[11px] font-bold">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{selectedRepo.healthScore}% Health</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-border/60 bg-secondary/50 text-muted-foreground text-[11px] font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
                <span>Unscanned</span>
              </div>
            )}

            <div className="hidden md:inline-flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  describeSweepState(selectedRepo).active ? "bg-emerald-400" : "bg-muted-foreground"
                }`}
              />
              <span>Sweeps: {describeSweepState(selectedRepo).label}</span>
            </div>
          </div>
        </div>
      </main>

      {/* RIGHT AI ARCHAEOLOGIST SIDEBAR (Collapsible with Sticking Edge Button) */}
      <AiChatSidebar
        repoName={selectedRepo?.name || "Codebase"}
        repositoryId={selectedRepo?.id}
        initialChatId={sidebarInitialChatId}
        isOpen={isAiSidebarOpen}
        onToggleOpen={() => setIsAiSidebarOpen(!isAiSidebarOpen)}
        onFileReview={handleFileReview}
      />
    </div>
  );
}
