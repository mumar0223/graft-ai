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
  LayoutDashboard,
  Bot,
  Network,
  Workflow,
  GitPullRequest,
  Plus,
  User,
  Settings,
} from "lucide-react";

interface SearchResultRepo {
  id: string;
  name: string;
  fullName: string;
  language: string | null;
  /** Null until a sweep has scanned the repository. */
  healthScore: number | null;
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

interface FixedItem {
  title: string;
  category: "Navigation" | "Quick Actions";
  url: string;
  description: string;
  icon: React.ElementType;
  badge?: string;
  accent?: string;
}

const FIXED_QUICK_ITEMS: FixedItem[] = [
  {
    title: "Dashboard Overview",
    category: "Navigation",
    url: "/dashboard",
    description: "System health telemetry, sweep progress & active repositories",
    icon: LayoutDashboard,
    badge: "Main",
    accent: "text-emerald-400 border-emerald-500/30 bg-emerald-950/30",
  },
  {
    title: "Agent Studio",
    category: "Navigation",
    url: "/dashboard/agent-studio",
    description: "Autonomous swarm orchestration & codemod synthesis workspace",
    icon: Bot,
    badge: "AI",
    accent: "text-crimson border-crimson/30 bg-crimson/15",
  },
  {
    title: "Codebase Map",
    category: "Navigation",
    url: "/dashboard/codebase-map",
    description: "Interactive 3D AST dependency topology & blast radius",
    icon: Network,
    accent: "text-blue-400 border-blue-500/30 bg-blue-950/30",
  },
  {
    title: "Nightly Automations",
    category: "Navigation",
    url: "/dashboard/automations",
    description: "5-stage automated modernization pipeline & cron runners",
    icon: Workflow,
    accent: "text-purple-400 border-purple-500/30 bg-purple-950/30",
  },
  {
    title: "Migration Studio",
    category: "Navigation",
    url: "/dashboard/migration-studio",
    description: "Interactive AST codemods with split diff review",
    icon: GitPullRequest,
    accent: "text-amber-400 border-amber-500/30 bg-amber-950/30",
  },
  {
    title: "Security Watch",
    category: "Navigation",
    url: "/dashboard/vulnerabilities",
    description: "CVE sentinel, advisory alerts & vulnerability scanner",
    icon: ShieldAlert,
    accent: "text-rose-400 border-rose-500/30 bg-rose-950/30",
  },
  {
    title: "Import New Repositories",
    category: "Quick Actions",
    url: "/dashboard/connect/import",
    description: "Discover and import GitHub repositories with automated webhooks",
    icon: Plus,
    badge: "+ Add",
    accent: "text-emerald-400 border-emerald-500/30 bg-emerald-950/30",
  },
  {
    title: "Manage GitHub Connections",
    category: "Quick Actions",
    url: "/dashboard/connect",
    description: "Manage connected repositories, webhook status, and OAuth",
    icon: GitBranch,
    accent: "text-cyan-400 border-cyan-500/30 bg-cyan-950/30",
  },
  {
    title: "Developer Profile",
    category: "Quick Actions",
    url: "/dashboard/profile",
    description: "OAuth identity bindings, developer bio & account credentials",
    icon: User,
    accent: "text-zinc-300 border-zinc-700 bg-zinc-800/40",
  },
  {
    title: "Settings & Appearance",
    category: "Quick Actions",
    url: "/dashboard/settings",
    description: "Theme appearance, color accent palette, and strict TypeScript controls",
    icon: Settings,
    accent: "text-zinc-300 border-zinc-700 bg-zinc-800/40",
  },
];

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

  // Fetch search results only when there is a typed query
  const performSearch = React.useCallback(async (searchQuery: string) => {
    if (!searchQuery) {
      setRepositories([]);
      setFindings([]);
      setNavigation([]);
      setLoading(false);
      return;
    }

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

    if (!val.trim()) {
      setRepositories([]);
      setFindings([]);
      setNavigation([]);
      setLoading(false);
      return;
    }

    debounceRef.current = setTimeout(() => {
      performSearch(val.trim());
    }, 250);
  };

  // Reset query on close
  React.useEffect(() => {
    if (!isOpen) {
      setQuery("");
      setRepositories([]);
      setFindings([]);
      setNavigation([]);
      setLoading(false);
    }
  }, [isOpen]);

  const handleSelect = (url: string) => {
    onClose();
    router.push(url);
  };

  if (!isOpen) return null;

  const isSearching = Boolean(query.trim());
  const hasSearchResults =
    repositories.length > 0 || findings.length > 0 || navigation.length > 0;

  const navFixedItems = FIXED_QUICK_ITEMS.filter((i) => i.category === "Navigation");
  const actionFixedItems = FIXED_QUICK_ITEMS.filter((i) => i.category === "Quick Actions");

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
          shouldFilter={false} // Backend handles precise search matching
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

          {/* Results List */}
          <div className="flex-1 overflow-y-auto max-h-[60vh] p-2 space-y-4">
            {/* ------------------------------------------------------------- */}
            {/* STATE A: NO QUERY TYPED -> INSTANT FIXED DEFAULT SUGGESTIONS */}
            {/* ------------------------------------------------------------- */}
            {!isSearching && (
              <>
                {/* Navigation Group */}
                <div>
                  <div className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Terminal className="w-3 h-3 text-crimson" />
                    <span>Quick Navigation</span>
                  </div>
                  <div className="space-y-1 mt-1">
                    {navFixedItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.url}
                          onClick={() => handleSelect(item.url)}
                          className="group flex items-center justify-between px-3 py-2 rounded-xl border border-transparent hover:border-crimson/30 hover:bg-secondary/40 cursor-pointer transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                                item.accent || "border-border bg-secondary text-muted-foreground"
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <div className="text-xs font-mono font-bold text-foreground group-hover:text-crimson transition-colors flex items-center gap-2">
                                <span>{item.title}</span>
                                {item.badge && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-mono border border-crimson/40 bg-crimson/15 text-crimson">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-mono text-muted-foreground">
                                {item.description}
                              </div>
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-crimson transition-colors" />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Actions Group */}
                <div>
                  <div className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Workflow className="w-3 h-3 text-emerald-400" />
                    <span>Quick Actions</span>
                  </div>
                  <div className="space-y-1 mt-1">
                    {actionFixedItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.url}
                          onClick={() => handleSelect(item.url)}
                          className="group flex items-center justify-between px-3 py-2 rounded-xl border border-transparent hover:border-emerald-500/30 hover:bg-secondary/40 cursor-pointer transition-all"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
                                item.accent || "border-border bg-secondary text-muted-foreground"
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <div className="text-xs font-mono font-bold text-foreground group-hover:text-emerald-400 transition-colors flex items-center gap-2">
                                <span>{item.title}</span>
                                {item.badge && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-mono border border-emerald-500/30 bg-emerald-950/30 text-emerald-400">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-mono text-muted-foreground">
                                {item.description}
                              </div>
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-emerald-400 transition-colors" />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* ------------------------------------------------------------- */}
            {/* STATE B: USER IS TYPING -> DYNAMIC SEARCH RESULTS */}
            {/* ------------------------------------------------------------- */}
            {isSearching && (
              <>
                {/* Empty state */}
                {!loading && !hasSearchResults && (
                  <div className="py-12 text-center text-xs font-mono text-muted-foreground">
                    No connected repositories, flagged symbols, or pages found matching &quot;{query}&quot;.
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
                              {repo.healthScore === null ? "Unscanned" : `Score: ${repo.healthScore}%`}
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
                          onClick={() =>
                            handleSelect(
                              `/dashboard/migration-studio/review?repo=${f.repositoryId}&file=${encodeURIComponent(
                                f.filePath
                              )}`
                            )
                          }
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

                {/* Matching Navigation Routes */}
                {navigation.length > 0 && (
                  <div>
                    <div className="px-3 py-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Terminal className="w-3 h-3" />
                      <span>Matching Pages</span>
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
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 border-t border-border/60 bg-secondary/10 flex items-center justify-between text-[10px] font-mono text-muted-foreground shrink-0">
            <span>{!isSearching ? "Type to search repos & symbols • ESC to close" : "Click outside or ESC to close."}</span>
            <span>Graft AI v2.0</span>
          </div>
        </Command>
      </div>
    </div>
  );
}
