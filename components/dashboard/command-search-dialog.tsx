"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  Search,
  GitBranch,
  Code2,
  Terminal,
  ArrowRight,
  RefreshCw,
  X,
  FileCode,
  ShieldAlert,
} from "lucide-react";

interface SearchResultRepo {
  id: string;
  name: string;
  fullName: string;
  language: string | null;
  healthScore: number;
}

interface SearchResultFinding {
  id: string;
  symbolName: string;
  filePath: string;
  replacementSymbol: string | null;
  status: string;
  repositoryId: string;
  repository: {
    name: string;
  };
}

interface SearchResultNav {
  title: string;
  category: string;
  url: string;
  description: string;
}

interface CommandSearchDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CommandSearchDialog({ isOpen, onClose }: CommandSearchDialogProps) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [repositories, setRepositories] = React.useState<SearchResultRepo[]>([]);
  const [findings, setFindings] = React.useState<SearchResultFinding[]>([]);
  const [navigation, setNavigation] = React.useState<SearchResultNav[]>([]);

  // Debounced search timer
  const debounceRef = React.useRef<NodeJS.Timeout | null>(null);

  // Keyboard shortcut listener for Esc and Ctrl+K / Cmd+K
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isOpen) {
          onClose();
        }
      }
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch search results debounced
  const performSearch = React.useCallback(async (searchQuery: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
      if (res.ok) {
        const data = await res.json();
        setRepositories(data.repositories || []);
        setFindings(data.findings || []);
        setNavigation(data.navigation || []);
      }
    } catch (err) {
      console.error("Search fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      performSearch(val.trim());
    }, 300);
  };

  // Initial load when opened with empty query
  React.useEffect(() => {
    if (isOpen) {
      performSearch("");
    } else {
      setQuery("");
    }
  }, [isOpen, performSearch]);

  const handleSelect = (url: string) => {
    onClose();
    router.push(url);
  };

  if (!isOpen) return null;

  const hasResults =
    repositories.length > 0 || findings.length > 0 || navigation.length > 0;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-100"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-card border border-border/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150"
      >
        <Command
          className="w-full text-foreground flex flex-col h-full"
          shouldFilter={false} // Backend handles precise filtering
        >
          {/* Search Header */}
          <div className="flex items-center px-4 py-3.5 border-b border-border/60 gap-3 bg-secondary/20 shrink-0">
            <Search className="w-4 h-4 text-crimson shrink-0" />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Search connected repos, deprecated symbols, pages..."
              className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground font-mono outline-none"
            />
            {loading ? (
              <RefreshCw className="w-4 h-4 text-muted-foreground animate-spin shrink-0" />
            ) : query ? (
              <button
                type="button"
                onClick={() => handleQueryChange("")}
                className="text-muted-foreground hover:text-foreground p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <kbd className="rounded border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] text-muted-foreground select-none">
                ESC
              </kbd>
            )}
          </div>

          {/* Results List (Constrained scrollable area) */}
          <div className="flex-1 overflow-y-auto max-h-[60vh] p-2 space-y-4">
            {/* Empty state */}
            {!loading && query && !hasResults && (
              <div className="py-12 text-center text-xs font-mono text-muted-foreground">
                No connected repositories or flagged symbols found matching &quot;{query}&quot;.
              </div>
            )}

            {/* Connected Repositories */}
            {repositories.length > 0 && (
              <div>
                <div className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-crimson flex items-center gap-1.5">
                  <GitBranch className="w-3 h-3" />
                  <span>Connected Repositories</span>
                </div>
                <div className="space-y-1 mt-1">
                  {repositories.map((repo) => (
                    <div
                      key={repo.id}
                      onClick={() => handleSelect(`/dashboard`)}
                      className="group flex items-center justify-between px-3 py-2.5 rounded-xl border border-transparent hover:border-crimson/40 hover:bg-secondary/40 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-7 h-7 rounded-lg bg-emerald-950/40 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                          <GitBranch className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="text-xs font-mono font-bold text-foreground group-hover:text-crimson transition-colors">
                            {repo.name}
                          </div>
                          <div className="text-[10px] font-mono text-muted-foreground">
                            {repo.fullName}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {repo.language && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-secondary border border-border text-muted-foreground">
                            {repo.language}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950/40 border border-emerald-500/30 text-emerald-400">
                          Score: {repo.healthScore}%
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-crimson transition-colors" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Deprecation Findings */}
            {findings.length > 0 && (
              <div>
                <div className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-3 h-3" />
                  <span>Flagged Deprecations</span>
                </div>
                <div className="space-y-1 mt-1">
                  {findings.map((f) => (
                    <div
                      key={f.id}
                      onClick={() => handleSelect(`/dashboard/migration-studio/review?repo=${f.repositoryId}&file=${encodeURIComponent(f.filePath)}`)}
                      className="group flex items-center justify-between px-3 py-2.5 rounded-xl border border-transparent hover:border-amber-500/40 hover:bg-secondary/40 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-7 h-7 rounded-lg bg-amber-950/40 border border-amber-500/30 flex items-center justify-center text-amber-400">
                          <Code2 className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="text-xs font-mono font-bold text-foreground group-hover:text-amber-400 transition-colors flex items-center gap-2">
                            <span>{f.symbolName}</span>
                            {f.replacementSymbol && (
                              <span className="text-[10px] text-emerald-400 font-normal">
                                → {f.replacementSymbol}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-muted-foreground flex items-center gap-1.5">
                            <FileCode className="w-3 h-3 text-muted-foreground" />
                            <span>{f.filePath}</span>
                            <span>•</span>
                            <span>{f.repository.name}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-secondary border border-border text-muted-foreground">
                          {f.status}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-amber-400 transition-colors" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Navigation Routes */}
            {navigation.length > 0 && (
              <div>
                <div className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Terminal className="w-3 h-3" />
                  <span>Quick Navigation</span>
                </div>
                <div className="space-y-1 mt-1">
                  {navigation.map((nav) => (
                    <div
                      key={nav.url}
                      onClick={() => handleSelect(nav.url)}
                      className="group flex items-center justify-between px-3 py-2 rounded-xl border border-transparent hover:border-border hover:bg-secondary/40 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-7 h-7 rounded-lg bg-secondary border border-border flex items-center justify-center text-muted-foreground">
                          <Terminal className="w-3.5 h-3.5" />
                        </div>
                        <div>
                          <div className="text-xs font-mono font-bold text-foreground group-hover:text-crimson transition-colors">
                            {nav.title}
                          </div>
                          <div className="text-[10px] font-mono text-muted-foreground">
                            {nav.description}
                          </div>
                        </div>
                      </div>

                      <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-crimson transition-colors" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer note */}
          <div className="px-4 py-2 border-t border-border/60 bg-secondary/10 flex items-center justify-between text-[10px] font-mono text-muted-foreground shrink-0">
            <span>Click outside or ESC to close.</span>
            <span>Graft AI v2.0</span>
          </div>
        </Command>
      </div>
    </div>
  );
}
