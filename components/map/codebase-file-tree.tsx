"use client";

import * as React from "react";
import {
  Folder,
  FolderOpen,
  FileCode,
  FileText,
  Search,
  ChevronDown,
  ChevronRight,
  ShieldAlert,
  CheckCircle2,
  Lock,
  ArrowLeft,
} from "lucide-react";
import { isFilePathMatch } from "@/lib/ai/tab-streamer";

export interface FileNodeItem {
  id: string;
  name: string;
  path: string;
  type: "file" | "folder";
  language?: string;
  hasDeprecation?: boolean;
  deprecatedCount?: number;
  children?: FileNodeItem[];
}

interface CodebaseFileTreeProps {
  files: FileNodeItem[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedFilePath: string | null;
  onSelectFile: (node: FileNodeItem) => void;
  reviewedFiles?: string[];
  onBack?: () => void;
}

export function CodebaseFileTree({
  files,
  searchQuery,
  onSearchChange,
  selectedFilePath,
  onSelectFile,
  reviewedFiles = [],
  onBack,
}: CodebaseFileTreeProps) {
  return (
    <div className="w-full h-full flex-1 flex flex-col select-none bg-transparent overflow-hidden">
      {/* Top Controls Row: Icon-only Back button -> Search Bar */}
      <div className="p-4 border-b border-[#261829] shrink-0 flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="cursor-pointer h-10 w-10 shrink-0 flex items-center justify-center rounded-xl border border-[#28192D] bg-[#140D18] text-zinc-400 hover:text-white hover:border-[#FF2A5F]/40 transition-colors shadow-sm"
            title="Back to All Repositories"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search files and directories (e.g. page.tsx, auth.ts)..."
            className="w-full h-10 rounded-xl border border-[#28192D] bg-[#140D18] pl-11 pr-4 text-xs text-white placeholder:text-zinc-500 focus:border-[#FF2A5F]/60 focus:outline-none focus:ring-1 focus:ring-[#FF2A5F]/40 transition-colors"
          />
        </div>
      </div>

      {/* Accordion File Tree: Sits directly on background, flex-1 scrolling */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {files.length === 0 ? (
          <div className="p-12 text-center text-zinc-500 text-xs font-mono">
            No files found matching "{searchQuery}".
          </div>
        ) : (
          files.map((item) => (
            <TreeItem
              key={item.id}
              node={item}
              depth={0}
              searchQuery={searchQuery}
              selectedFilePath={selectedFilePath}
              onSelectFile={onSelectFile}
              reviewedFiles={reviewedFiles}
            />
          ))
        )}
      </div>
    </div>
  );
}

function hasReviewedDescendant(node: FileNodeItem, reviewedFiles: string[]): boolean {
  if (!reviewedFiles || reviewedFiles.length === 0) return false;
  if (node.type === "file") {
    return isFilePathMatch(node.path, reviewedFiles);
  }
  if (!node.children || node.children.length === 0) return false;
  return node.children.some((child) => hasReviewedDescendant(child, reviewedFiles));
}

function TreeItem({
  node,
  depth,
  searchQuery,
  selectedFilePath,
  onSelectFile,
  reviewedFiles,
}: {
  node: FileNodeItem;
  depth: number;
  searchQuery: string;
  selectedFilePath: string | null;
  onSelectFile: (node: FileNodeItem) => void;
  reviewedFiles: string[];
}) {
  const isFolder = node.type === "folder";
  const isSelected = selectedFilePath === node.path;
  const isActivelyReviewed = !isFolder && isFilePathMatch(node.path, reviewedFiles);
  const hasReviewedChild = isFolder && hasReviewedDescendant(node, reviewedFiles);

  const activeAutoKey = searchQuery
    ? `s:${searchQuery}`
    : hasReviewedChild
    ? `r:${reviewedFiles.join("|")}`
    : "";

  const [openState, setOpenState] = React.useState<{
    autoKey: string;
    open: boolean;
  }>({
    autoKey: activeAutoKey,
    open: depth < 2 || Boolean(searchQuery) || hasReviewedChild,
  });

  const isOpen =
    openState.autoKey !== activeAutoKey
      ? activeAutoKey.length > 0 || openState.open
      : openState.open;

  return (
    <div className="space-y-0.5">
      <div
        onClick={() => {
          if (isFolder) {
            setOpenState({ autoKey: activeAutoKey, open: !isOpen });
          } else {
            onSelectFile(node);
          }
        }}
        style={{ paddingLeft: `${depth * 18 + 8}px` }}
        className={`group cursor-pointer flex items-center justify-between py-1.5 pr-3 rounded-lg text-xs font-mono transition-all ${
          isSelected
            ? "bg-[#1F0E20] text-white border border-[#FF2A5F]/40"
            : isActivelyReviewed
            ? "bg-[#FF2A5F]/10 border border-[#FF2A5F]/35 shadow-[0_0_16px_rgba(255,42,95,0.2)]"
            : "text-zinc-300 hover:text-white hover:bg-[#140D18]"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {/* Chevron for folder */}
          {isFolder ? (
            <span className="text-zinc-500 group-hover:text-zinc-300">
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </span>
          ) : (
            <span className="w-3.5" />
          )}

          {/* Folder / File Icon */}
          {isFolder ? (
            isOpen ? (
              <FolderOpen className="h-4 w-4 text-[#F59E0B] shrink-0" />
            ) : (
              <Folder className="h-4 w-4 text-[#F59E0B] shrink-0" />
            )
          ) : (
            <FileCode
              className={`h-4 w-4 shrink-0 transition-all ${
                isActivelyReviewed
                  ? "text-[#FF2A5F] drop-shadow-[0_0_6px_rgba(255,42,95,0.9)]"
                  : "text-zinc-400 group-hover:text-zinc-200"
              }`}
            />
          )}

          {/* Name */}
          <span
            className={`truncate transition-all ${
              isActivelyReviewed
                ? "text-[#FF2A5F] font-bold drop-shadow-[0_0_8px_rgba(255,42,95,0.9)]"
                : hasReviewedChild
                ? "text-[#FF6B8E] font-semibold"
                : ""
            }`}
          >
            {node.name}
          </span>

          {/* AI Actively Reviewing Badge */}
          {isActivelyReviewed && (
            <span className="inline-flex items-center gap-1 rounded bg-[#FF2A5F]/20 border border-[#FF2A5F]/45 px-1.5 py-0.2 text-[10px] text-[#FF2A5F] font-mono shadow-[0_0_10px_rgba(255,42,95,0.45)] animate-pulse shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF2A5F]" />
              AI Inspecting
            </span>
          )}
        </div>

        {/* Deprecation Warning Dots / Badges */}
        {node.hasDeprecation && (
          <div className="flex items-center gap-1.5">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF2A5F] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF2A5F]" />
            </span>
            {node.deprecatedCount && (
              <span className="text-[10px] text-[#FF2A5F] font-mono">
                {node.deprecatedCount} deprecation{node.deprecatedCount > 1 ? "s" : ""}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Children */}
      {isFolder && isOpen && node.children && (
        <div className="space-y-0.5">
          {node.children.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              searchQuery={searchQuery}
              selectedFilePath={selectedFilePath}
              onSelectFile={onSelectFile}
              reviewedFiles={reviewedFiles}
            />
          ))}
        </div>
      )}
    </div>
  );
}
