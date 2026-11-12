"use client";

import * as React from "react";
import Link from "next/link";
import { formatDistance } from "date-fns";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  GitBranch,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { VulnerabilityHubData } from "@/lib/security/vulnerability-queries";

interface SecurityWatchHubProps {
  initialData: VulnerabilityHubData;
}

function formatRelTime(iso: string | null, refMs: number): string {
  if (!iso) return "Not audited yet";
  try {
    return formatDistance(new Date(iso), new Date(refMs), { addSuffix: true });
  } catch {
    return "—";
  }
}

export function SecurityWatchHub({ initialData }: SecurityWatchHubProps) {
  const [data, setData] = React.useState<VulnerabilityHubData>(initialData);
  const [nowMs, setNowMs] = React.useState<number>(initialData.serverTimestamp);
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<"ALL" | "VULNERABLE" | "CODE_IMPACT" | "CLEAN">("ALL");
  const [scanningAll, setScanningAll] = React.useState(false);
  const [scanningRepoId, setScanningRepoId] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{ type: "INFO" | "ERROR"; message: string } | null>(
    null
  );

  React.useEffect(() => {
    const timer = setTimeout(() => setNowMs(Date.now()), 0);
    return () => clearTimeout(timer);
  }, []);

  const refreshHub = React.useCallback(async () => {
    try {
      const res = await fetch("/api/vulnerabilities", { cache: "no-store" });
      if (res.ok) {
        const fresh = (await res.json()) as VulnerabilityHubData;
        setData(fresh);
        setNowMs(fresh.serverTimestamp || Date.now());
      }
    } catch {
      // keep existing state cleanly
    }
  }, []);

  // Refresh ONLY while any background `after()` scan is RUNNING
  React.useEffect(() => {
    if (!data.anyScanning) return;
    const timer = setInterval(() => {
      void refreshHub();
      window.dispatchEvent(new CustomEvent("graft:fetch-notifications"));
    }, 2500);
    return () => clearInterval(timer);
  }, [data.anyScanning, refreshHub]);

  const handleScan = async (repositoryId?: string) => {
    if (repositoryId) setScanningRepoId(repositoryId);
    else setScanningAll(true);
    setNotice(null);

    try {
      const res = await fetch("/api/vulnerabilities/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(repositoryId ? { repositoryId } : { scanAll: true }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) {
        setNotice({ type: "ERROR", message: payload.error || "Unable to launch security audit." });
        return;
      }
      setNotice({
        type: "INFO",
        message: payload.message || "Background vulnerability audit started via Next.js after().",
      });
      await refreshHub();
    } catch {
      setNotice({ type: "ERROR", message: "Unable to reach vulnerability scanner endpoint." });
    } finally {
      setScanningRepoId(null);
      setScanningAll(false);
    }
  };

  const filteredRepos = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.repositories.filter((r) => {
      if (q && !r.fullName.toLowerCase().includes(q) && !r.language.toLowerCase().includes(q)) {
        return false;
      }
      if (filter === "VULNERABLE") return r.vulnerableCount > 0;
      if (filter === "CODE_IMPACT") return r.codeChangeCount > 0;
      if (filter === "CLEAN") return r.vulnerableCount === 0;
      return true;
    });
  }, [data.repositories, search, filter]);

  const { summary } = data;

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8">
        <div className="w-full max-w-6xl mx-auto space-y-6">
          {/* Header Banner */}
          <div className="rounded-2xl border border-border/70 bg-card/80 backdrop-blur-2xl p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#FF2A5F]" />
                <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Security Watch &amp; Package Compatibility Service
                </span>
                {data.anyScanning && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 px-2.5 py-0.5 text-[10.5px] font-mono text-[#FF6B8E]">
                    <RefreshCw className="h-3 w-3 animate-spin" />
                    Auditing {summary.runningRepos} Repo(s)
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                Vulnerability &amp; Advisory Watchlist
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl font-sans">
                Repositories ranked by live OSV.dev advisory exposure, safe Upgrade or Downgrade
                paths, and AST checks verifying whether your source code needs changes or can stay untouched.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={scanningAll || data.anyScanning || summary.totalRepos === 0}
                onClick={() => handleScan()}
                className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-crimson bg-crimson hover:bg-crimson/90 text-white px-4 py-2.5 text-xs font-mono font-semibold shadow-crimson-glow transition-all disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${scanningAll || data.anyScanning ? "animate-spin" : ""}`} />
                <span>{data.anyScanning ? "Scanning Active..." : "Scan All Repositories"}</span>
              </button>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border/80 bg-secondary/60 hover:border-crimson/50 px-3.5 py-2.5 text-xs font-mono text-foreground transition-colors"
              >
                Dashboard
              </Link>
            </div>
          </div>

          {notice && (
            <div
              className={`rounded-xl border px-4 py-3 text-xs font-mono flex items-center justify-between gap-2 ${
                notice.type === "ERROR"
                  ? "border-rose-500/40 bg-rose-950/35 text-rose-300"
                  : "border-[#FF2A5F]/40 bg-[#1A0E1B]/90 text-[#FF6B8E]"
              }`}
            >
              <span>{notice.message}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="cursor-pointer px-1 text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>
          )}

          {/* Global Security Counters */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-5">
              <div className="flex items-center justify-between text-muted-foreground mb-2">
                <span className="text-xs">Total Vulnerable Packages</span>
                <ShieldAlert className="h-4 w-4 text-[#FF2A5F]" />
              </div>
              <div className="text-2xl font-black font-mono text-foreground">
                {summary.vulnerablePackages}
              </div>
              <div className="mt-1.5 text-[11px] font-mono text-muted-foreground">
                <span className="text-rose-400">{summary.criticalCount} Critical</span>
                {" • "}
                <span className="text-amber-400">{summary.highCount} High</span>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-5">
              <div className="flex items-center justify-between text-muted-foreground mb-2">
                <span className="text-xs">Version Actions Needed</span>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black font-mono text-foreground">
                {summary.upgradeCount + summary.downgradeCount}
              </div>
              <div className="mt-1.5 text-[11px] font-mono text-muted-foreground flex items-center gap-2">
                <span className="text-emerald-400 inline-flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" /> {summary.upgradeCount} Upgrade
                </span>
                <span className="text-amber-400 inline-flex items-center gap-1">
                  <TrendingDown className="h-3 w-3" /> {summary.downgradeCount} Downgrade
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-5">
              <div className="flex items-center justify-between text-muted-foreground mb-2">
                <span className="text-xs">Code Compatibility Verdict</span>
                <Code2 className="h-4 w-4 text-[#FF2A5F]" />
              </div>
              <div className="text-2xl font-black font-mono text-foreground">
                {summary.codeChangeCount}
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">Require Edits</span>
              </div>
              <div className="mt-1.5 text-[11px] font-mono text-sky-400">
                {summary.leaveAsIsCount} Safe to Leave Code As-Is
              </div>
            </div>

            <div className="rounded-xl border border-border/70 bg-card/75 backdrop-blur-xl p-5">
              <div className="flex items-center justify-between text-muted-foreground mb-2">
                <span className="text-xs">Repository Coverage</span>
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black font-mono text-foreground">
                {summary.auditedRepos}/{summary.totalRepos}
              </div>
              <div className="mt-1.5 text-[11px] font-mono text-muted-foreground">
                Audited repositories
              </div>
            </div>
          </div>

          {/* Repositories Ranked List */}
          <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl overflow-hidden shadow-lg">
            <div className="p-5 border-b border-border/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { key: "ALL", label: "All Repos" },
                    { key: "VULNERABLE", label: "Vulnerable" },
                    { key: "CODE_IMPACT", label: "Needs Code Update" },
                    { key: "CLEAN", label: "Clean / Unscanned" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-mono border transition-colors ${
                      filter === tab.key
                        ? "border-[#FF2A5F] bg-[#FF2A5F]/15 text-white font-semibold"
                        : "border-border/70 bg-secondary/40 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter repositories..."
                  className="h-8 rounded-lg border border-border/80 bg-secondary/50 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-crimson focus:outline-none"
                />
              </div>
            </div>

            {filteredRepos.length === 0 ? (
              <div className="p-10 text-center text-xs font-mono text-muted-foreground">
                {data.repositories.length === 0
                  ? "No repositories connected yet. Connect a GitHub repo first to audit its packages."
                  : "No repositories match this filter."}
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {filteredRepos.map((repo) => {
                  const isRunning = repo.status === "RUNNING";
                  const hasRisk = repo.vulnerableCount > 0;

                  return (
                    <div
                      key={repo.repositoryId}
                      className="p-5 hover:bg-secondary/25 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <GitBranch className="h-4 w-4 text-crimson shrink-0" />
                          <Link
                            href={`/dashboard/vulnerabilities/${repo.repositoryId}`}
                            className="font-mono text-sm font-bold text-foreground hover:text-[#FF6B8E] transition-colors truncate"
                          >
                            {repo.fullName}
                          </Link>

                          <span className="rounded border border-border/70 bg-secondary/60 px-2 py-0.5 text-[10.5px] font-mono text-muted-foreground">
                            {repo.manifestType || repo.language}
                          </span>

                          {isRunning ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 px-2 py-0.5 text-[10.5px] font-mono text-[#FF6B8E]">
                              <RefreshCw className="h-3 w-3 animate-spin" />
                              Scanning Packages...
                            </span>
                          ) : repo.status === "UNSCANNED" ? (
                            <span className="rounded-full border border-border bg-secondary/70 px-2 py-0.5 text-[10.5px] font-mono text-zinc-400">
                              Unscanned
                            </span>
                          ) : hasRisk ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 px-2.5 py-0.5 text-[10.5px] font-mono font-bold text-[#FF6B8E]">
                              <AlertTriangle className="h-3 w-3" />
                              Risk Score {repo.riskScore}/100 • {repo.vulnerableCount} Vulnerable
                            </span>
                          ) : repo.status === "FAILED" ? (
                            <span className="rounded-full border border-rose-500/40 bg-rose-950/40 px-2 py-0.5 text-[10.5px] font-mono text-rose-300">
                              Audit Failed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10.5px] font-mono font-semibold text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" />
                              0 Known CVEs ({repo.totalPackages} Packages)
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-muted-foreground">
                          <span>Packages: {repo.totalPackages || "—"}</span>
                          <span>•</span>
                          <span className="text-emerald-400">{repo.upgradeCount} Upgrade(s)</span>
                          <span>•</span>
                          <span className="text-amber-400">{repo.downgradeCount} Downgrade(s)</span>
                          <span>•</span>
                          <span className={repo.codeChangeCount > 0 ? "text-[#FF6B8E] font-semibold" : "text-sky-400"}>
                            {repo.codeChangeCount > 0
                              ? `${repo.codeChangeCount} Code Update Required`
                              : `${repo.leaveAsIsCount} Leave Code As-Is`}
                          </span>
                          <span>•</span>
                          <span>Checked: {formatRelTime(repo.scannedAt, nowMs)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          disabled={isRunning || scanningRepoId === repo.repositoryId}
                          onClick={() => handleScan(repo.repositoryId)}
                          className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-border/80 bg-secondary/60 hover:border-crimson/50 px-3 py-2 text-xs font-mono text-foreground transition-colors disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${isRunning ? "animate-spin" : ""}`} />
                          <span>{isRunning ? "Auditing..." : "Scan Now"}</span>
                        </button>

                        <Link
                          href={`/dashboard/vulnerabilities/${repo.repositoryId}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#FF2A5F]/45 bg-[#FF2A5F]/15 hover:bg-[#FF2A5F] text-[#FF6B8E] hover:text-white px-3.5 py-2 text-xs font-mono font-semibold transition-all"
                        >
                          <span>See Vulnerabilities</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

