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
import { ArchitectureNodeGraph, type GraphNode, type GraphEdge } from "./architecture-node-graph";
import { AiChatSidebar } from "../ai/ai-chat-sidebar";

export interface RepositoryOption {
  id: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language?: string | null;
  healthScore: number;
  outdatedDepsCount?: number;
  deprecatedApisCount?: number;
  verifiedFixedCount?: number;
  lastScanAt?: string | null;
}

interface CodebaseMapCockpitProps {
  repositories: RepositoryOption[];
  initialRepoId?: string | null;
}

export function CodebaseMapCockpit({
  repositories,
  initialRepoId = null,
}: CodebaseMapCockpitProps) {
  const router = useRouter();

  // Active repo ID controls whether we are in Phase 1 (list grid) or Phase 2 (full map canvas)
  const [activeRepoId, setActiveRepoId] = React.useState<string | null>(initialRepoId);
  const [previewRepoId, setPreviewRepoId] = React.useState<string>(
    initialRepoId || repositories[0]?.id || ""
  );

  const [activeTab, setActiveTab] = React.useState<"files" | "graph">("graph");
  const [isAiSidebarOpen, setIsAiSidebarOpen] = React.useState(true);
  const [fileSearch, setFileSearch] = React.useState("");
  const [selectedFilePath, setSelectedFilePath] = React.useState<string | null>(null);
  const [reviewedFiles, setReviewedFiles] = React.useState<string[]>([]);
  const [searchRepoQuery, setSearchRepoQuery] = React.useState("");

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
    setActiveRepoId(repoId);
    setPreviewRepoId(repoId);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("repo", repoId);
      window.history.pushState(null, "", url.toString());
    }
  };

  const handleBackToRepos = () => {
    setActiveRepoId(null);
    if (typeof window !== "undefined") {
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
      (r.language && r.language.toLowerCase().includes(searchRepoQuery.toLowerCase()))
  );

  // Mock sample file tree & graph for the selected repo
  const sampleFileTree: FileNodeItem[] = React.useMemo(() => [
    {
      id: "f-src",
      name: "src",
      path: "src",
      type: "folder",
      children: [
        {
          id: "f-app",
          name: "app",
          path: "src/app",
          type: "folder",
          children: [
            { id: "f-page", name: "page.tsx", path: "src/app/page.tsx", type: "file", language: "TypeScript" },
            { id: "f-layout", name: "layout.tsx", path: "src/app/layout.tsx", type: "file", language: "TypeScript" },
            {
              id: "f-checkout",
              name: "checkout.tsx",
              path: "src/app/checkout.tsx",
              type: "file",
              language: "TypeScript",
              hasDeprecation: true,
              deprecatedCount: 2,
            },
          ],
        },
        {
          id: "f-components",
          name: "components",
          path: "src/components",
          type: "folder",
          children: [
            { id: "f-nav", name: "navbar.tsx", path: "src/components/navbar.tsx", type: "file" },
            { id: "f-btn", name: "button.tsx", path: "src/components/button.tsx", type: "file" },
            {
              id: "f-modal",
              name: "dialog-modal.tsx",
              path: "src/components/dialog-modal.tsx",
              type: "file",
              hasDeprecation: true,
              deprecatedCount: 1,
            },
          ],
        },
        {
          id: "f-lib",
          name: "lib",
          path: "src/lib",
          type: "folder",
          children: [
            { id: "f-auth", name: "auth.ts", path: "src/lib/auth.ts", type: "file" },
            { id: "f-utils", name: "utils.ts", path: "src/lib/utils.ts", type: "file" },
            {
              id: "f-db",
              name: "prisma.ts",
              path: "src/lib/prisma.ts",
              type: "file",
              hasDeprecation: true,
              deprecatedCount: 1,
            },
          ],
        },
      ],
    },
    { id: "f-pkg", name: "package.json", path: "package.json", type: "file", language: "JSON" },
    { id: "f-tsconfig", name: "tsconfig.json", path: "tsconfig.json", type: "file", language: "JSON" },
  ], []);

  // Filtered tree
  const filteredTree = React.useMemo(() => {
    if (!fileSearch) return sampleFileTree;
    const filter = (nodes: FileNodeItem[]): FileNodeItem[] => {
      return nodes
        .map((node) => {
          if (node.type === "file") {
            return node.name.toLowerCase().includes(fileSearch.toLowerCase()) ? node : null;
          }
          const children = node.children ? filter(node.children) : [];
          if (children.length > 0 || node.name.toLowerCase().includes(fileSearch.toLowerCase())) {
            return { ...node, children };
          }
          return null;
        })
        .filter(Boolean) as FileNodeItem[];
    };
    return filter(sampleFileTree);
  }, [sampleFileTree, fileSearch]);

  // Graph nodes
  const graphNodes: GraphNode[] = React.useMemo(() => [
    { id: "n-root", name: "Root App", path: "src/app/layout.tsx", type: "file", category: "config", x: 400, y: 120, size: 22 },
    { id: "n-page", name: "page.tsx", path: "src/app/page.tsx", type: "file", category: "healthy", x: 260, y: 220, size: 16 },
    { id: "n-checkout", name: "checkout.tsx", path: "src/app/checkout.tsx", type: "file", category: "deprecated", x: 400, y: 240, size: 24, deprecatedSymbol: "router.push({ shallow: true })", line: 14 },
    { id: "n-nav", name: "navbar.tsx", path: "src/components/navbar.tsx", type: "file", category: "healthy", x: 540, y: 220, size: 16 },
    { id: "n-modal", name: "dialog-modal.tsx", path: "src/components/dialog-modal.tsx", type: "file", category: "deprecated", x: 320, y: 350, size: 20, deprecatedSymbol: "React.forwardRef deprecation", line: 28 },
    { id: "n-auth", name: "auth.ts", path: "src/lib/auth.ts", type: "file", category: "utility", x: 480, y: 350, size: 18 },
    { id: "n-db", name: "prisma.ts", path: "src/lib/prisma.ts", type: "file", category: "deprecated", x: 400, y: 460, size: 22, deprecatedSymbol: "Prisma 7 adapter upgrade", line: 8 },
    { id: "n-utils", name: "utils.ts", path: "src/lib/utils.ts", type: "file", category: "utility", x: 620, y: 340, size: 15 },
    { id: "n-pkg", name: "package.json", path: "package.json", type: "file", category: "config", x: 180, y: 340, size: 18 },
  ], []);

  const graphEdges: GraphEdge[] = React.useMemo(() => [
    { source: "n-root", target: "n-page" },
    { source: "n-root", target: "n-checkout" },
    { source: "n-root", target: "n-nav" },
    { source: "n-checkout", target: "n-modal" },
    { source: "n-checkout", target: "n-auth" },
    { source: "n-auth", target: "n-db" },
    { source: "n-nav", target: "n-utils" },
    { source: "n-page", target: "n-pkg" },
  ], []);

  // -------------------------------------------------------------
  // PHASE 1: CONNECTED REPOSITORIES INTELLIGENCE GRID (No ?repo=)
  // -------------------------------------------------------------
  if (!activeRepoId) {
    return (
      <div className="flex-1 flex flex-col h-full overflow-y-auto bg-[#09060C] p-6 lg:p-8 space-y-6 select-none">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#261829] pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#FF2A5F] shadow-[0_0_8px_#FF2A5F]" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#FF2A5F]">
                Architecture Explorer
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
              Codebase Architecture Maps
            </h1>
            <p className="text-xs text-zinc-400 font-sans">
              Select a repository to explore its real-time AST dependency graph and activate the AI Archaeologist.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard/connect"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#28192D] bg-[#140D18] text-xs font-semibold text-zinc-300 hover:text-white hover:border-[#FF2A5F]/40 transition-all shadow-sm"
            >
              <FolderGit2 className="h-4 w-4 text-[#FF2A5F]" />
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
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input
                type="text"
                value={searchRepoQuery}
                onChange={(e) => setSearchRepoQuery(e.target.value)}
                placeholder="Filter repositories by name, owner, or language..."
                className="w-full h-11 rounded-xl border border-[#28192D] bg-[#140D18] pl-11 pr-4 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF2A5F]/60 focus:outline-none focus:ring-1 focus:ring-[#FF2A5F]/40 transition-colors"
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
                    className={`group cursor-pointer rounded-2xl border p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isHighlighted
                        ? "border-[#FF2A5F]/60 bg-[#1A0E1B] shadow-[0_0_25px_rgba(255,42,95,0.18)]"
                        : "border-[#261829] bg-[#140D18] hover:border-zinc-700 hover:bg-[#180E1C]"
                    }`}
                  >
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg border border-[#28192D] bg-[#0E0812] flex items-center justify-center text-[#FF2A5F]">
                          <FolderGit2 className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-[#FF2A5F] transition-colors truncate">
                            {repo.fullName}
                          </h3>
                          <div className="flex items-center gap-2 text-[10px] text-zinc-400 font-mono">
                            <span className="flex items-center gap-1">
                              <GitBranch className="h-3 w-3 text-zinc-500" />
                              {repo.defaultBranch}
                            </span>
                            <span>•</span>
                            <span>{repo.language || "TypeScript"}</span>
                          </div>
                        </div>
                      </div>

                      {/* Metrics Badges */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[#28192D] bg-[#0E0812] text-[10.5px] font-mono text-zinc-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#FF2A5F]" />
                          <span>{repo.deprecatedApisCount || 0} Flagged</span>
                        </span>

                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[#28192D] bg-[#0E0812] text-[10.5px] font-mono text-zinc-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                          <span>{repo.verifiedFixedCount || 0} Fixed</span>
                        </span>

                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[#28192D] bg-[#0E0812] text-[10.5px] font-mono text-zinc-400">
                          <span>{repo.outdatedDepsCount || 0} Outdated</span>
                        </span>
                      </div>
                    </div>

                    {/* Health & Action */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-mono font-bold">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span>{repo.healthScore}% Health</span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenMap(repo.id);
                        }}
                        className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] text-white text-xs font-bold shadow-[0_0_12px_rgba(255,42,95,0.35)] hover:bg-[#E11D48] transition-all"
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
            <div className="rounded-2xl border border-[#28192D] bg-[#140D18] p-6 shadow-2xl space-y-6">
              {/* Card Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#261829] pb-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#FF2A5F]">
                    Selected Repository
                  </span>
                  <h2 className="text-base font-extrabold text-white">
                    {previewRepo?.fullName}
                  </h2>
                  <p className="text-xs text-zinc-400 font-sans">
                    Default branch: <span className="font-mono text-zinc-200">{previewRepo?.defaultBranch}</span>
                  </p>
                </div>

                <div className="px-3 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-xs font-mono font-bold">
                  {previewRepo?.healthScore}%
                </div>
              </div>

              {/* 4 Stat Cards */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#28192D] bg-[#0E0812] p-3 space-y-1">
                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                    Flagged Deprecations
                  </span>
                  <p className="text-lg font-bold text-[#FF2A5F] font-mono">
                    {previewRepo?.deprecatedApisCount || 0}
                  </p>
                  <p className="text-[10.5px] text-zinc-400">AST syntax violations</p>
                </div>

                <div className="rounded-xl border border-[#28192D] bg-[#0E0812] p-3 space-y-1">
                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                    Verified Fixed
                  </span>
                  <p className="text-lg font-bold text-[#10B981] font-mono">
                    {previewRepo?.verifiedFixedCount || 0}
                  </p>
                  <p className="text-[10.5px] text-zinc-400">Auto-resurrected</p>
                </div>

                <div className="rounded-xl border border-[#28192D] bg-[#0E0812] p-3 space-y-1">
                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                    Outdated Deps
                  </span>
                  <p className="text-lg font-bold text-[#F59E0B] font-mono">
                    {previewRepo?.outdatedDepsCount || 0}
                  </p>
                  <p className="text-[10.5px] text-zinc-400">Drifted versions</p>
                </div>

                <div className="rounded-xl border border-[#28192D] bg-[#0E0812] p-3 space-y-1">
                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
                    Language Stack
                  </span>
                  <p className="text-lg font-bold text-white font-mono truncate">
                    {previewRepo?.language || "TypeScript"}
                  </p>
                  <p className="text-[10.5px] text-zinc-400">React 19 / Next 15</p>
                </div>
              </div>

              {/* Architecture & Modernization Readiness Status */}
              <div className="space-y-2.5 rounded-xl border border-[#261829] bg-[#0E0812] p-3.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-zinc-400">AST Modernization Sweep:</span>
                  <span className="text-[#10B981] font-semibold">Active & Armed</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-zinc-400">AI Archaeologist:</span>
                  <span className="text-[#FF2A5F] font-semibold">Vertex AI Grounded</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-zinc-400">Autonomous PR Engine:</span>
                  <span className="text-zinc-300 font-semibold">Nightly at 02:00 UTC</span>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={() => handleOpenMap(previewRepo.id)}
                className="w-full cursor-pointer flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-[#FF2A5F] bg-[#FF2A5F] text-white text-xs font-extrabold shadow-[0_0_20px_rgba(255,42,95,0.4)] hover:bg-[#E11D48] transition-all"
              >
                <span>Explore Architecture Map & AI Archaeologist</span>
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
    <div className="flex-1 flex h-full overflow-hidden bg-[#09060C]">
      {/* CENTER STAGE: Direct Background Canvas, NO Card / NO Border */}
      <main className="flex-1 flex flex-col h-full overflow-hidden select-none min-w-0 relative">
        {/* Canvas Stage: Sits directly on background, full-width & full-height */}
        <div className="flex-1 w-full h-full relative overflow-hidden bg-[#09060C]">
          {/* Top-Right Stacked Vertical Tabs: Top is Architecture, Bottom is Code Files */}
          <div className="absolute top-4 right-4 z-20 flex flex-col gap-1.5 p-1 rounded-xl border border-[#28192D] bg-[#140D18]/90 backdrop-blur shadow-lg">
            <button
              type="button"
              onClick={() => setActiveTab("graph")}
              className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === "graph"
                  ? "bg-[#FF2A5F] text-white shadow-[0_0_12px_rgba(255,42,95,0.4)]"
                  : "text-zinc-400 hover:text-white hover:bg-[#1A0E1B]"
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
                  ? "bg-[#FF2A5F] text-white shadow-[0_0_12px_rgba(255,42,95,0.4)]"
                  : "text-zinc-400 hover:text-white hover:bg-[#1A0E1B]"
              }`}
            >
              <FileCode className="h-3.5 w-3.5" />
              <span>Code Files</span>
            </button>
          </div>

          {/* TAB 1: ARCHITECTURE NODE GRAPH */}
          {activeTab === "graph" && (
            <ArchitectureNodeGraph
              nodes={graphNodes}
              edges={graphEdges}
              reviewedFiles={reviewedFiles}
              onBack={handleBackToRepos}
              onSendToMigration={(node) => {
                router.push(`/dashboard/migrations?file=${encodeURIComponent(node.path)}`);
              }}
            />
          )}

          {/* TAB 2: CODE FILES EXPLORER */}
          {activeTab === "files" && (
            <CodebaseFileTree
              files={filteredTree}
              searchQuery={fileSearch}
              onSearchChange={setFileSearch}
              selectedFilePath={selectedFilePath}
              onSelectFile={(node) => setSelectedFilePath(node.path)}
              reviewedFiles={reviewedFiles}
              onBack={handleBackToRepos}
            />
          )}
        </div>

        {/* DEDICATED REPOSITORY FOOTER (Overflow-Y enabled for smaller screens, no overlapping) */}
        <div className="min-h-11 max-h-24 overflow-y-auto border-t border-[#261829] bg-[#0E0812]/95 backdrop-blur px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs font-mono shrink-0 select-none">
          {/* Left: Repository Identity */}
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="flex items-center gap-2">
              <FolderGit2 className="h-3.5 w-3.5 text-[#FF2A5F] shrink-0" />
              <span className="font-bold text-white truncate max-w-[220px] sm:max-w-md">
                {selectedRepo?.fullName}
              </span>
            </div>

            <span className="text-zinc-600 hidden xs:inline">•</span>

            <div className="flex items-center gap-1.5 text-zinc-400">
              <GitBranch className="h-3 w-3 text-zinc-500 shrink-0" />
              <span>{selectedRepo?.defaultBranch || "main"}</span>
            </div>

            <span className="text-zinc-600 hidden sm:inline">•</span>

            <span className="text-zinc-400 hidden sm:inline">
              {selectedRepo?.language || "TypeScript"}
            </span>
          </div>

          {/* Right: Health Badge & Status */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 text-[11px] font-bold">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>{selectedRepo?.healthScore}% Health</span>
            </div>

            <div className="hidden md:inline-flex items-center gap-1.5 text-[10.5px] text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              <span>Nightly AST Armed</span>
            </div>
          </div>
        </div>
      </main>

      {/* RIGHT AI ARCHAEOLOGIST SIDEBAR (Collapsible with Sticking Edge Button) */}
      <AiChatSidebar
        repoName={selectedRepo?.name || "Codebase"}
        repositoryId={selectedRepo?.id}
        isOpen={isAiSidebarOpen}
        onToggleOpen={() => setIsAiSidebarOpen(!isAiSidebarOpen)}
        onFileReview={(files) => setReviewedFiles(files)}
      />
    </div>
  );
}
