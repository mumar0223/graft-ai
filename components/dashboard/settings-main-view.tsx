"use client";

import * as React from "react";
import {
  Check,
  Shield,
  GitPullRequest,
  CheckCircle2,
  Terminal,
  RotateCcw,
} from "lucide-react";

interface SettingsState {
  isolatedContainer: boolean;
  autoOpenPRs: boolean;
  strictInvariants: boolean;
}

interface SettingsMainViewProps {
  user: {
    id: string;
    email: string;
    name?: string | null;
  };
  initialSettings?: Partial<SettingsState & { strictTypeScript?: boolean }>;
}

export function SettingsMainView({ user, initialSettings }: SettingsMainViewProps) {
  // Master Settings State
  const [settings, setSettings] = React.useState<SettingsState>({
    isolatedContainer: initialSettings?.isolatedContainer ?? true,
    autoOpenPRs: initialSettings?.autoOpenPRs ?? false,
    strictInvariants:
      initialSettings?.strictInvariants ?? initialSettings?.strictTypeScript ?? true,
  });

  // Floating Toast State
  const [toastMessage, setToastMessage] = React.useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  // Debounce reference for API syncing
  const debounceTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  const showToast = React.useCallback(
    (text: string, type: "success" | "error" = "success") => {
      setToastMessage({ text, type });
      setTimeout(() => {
        setToastMessage(null);
      }, 3500);
    },
    []
  );

  // Trigger Debounced Sync to Backend API
  const scheduleDebouncedSave = React.useCallback(
    (updatedSettings: SettingsState) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(async () => {
        try {
          const res = await fetch("/api/user/settings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(updatedSettings),
          });

          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "Failed to persist settings");
          }

          showToast("Updated the settings", "success");
        } catch (err: any) {
          showToast(err.message || "Failed to sync settings", "error");
        }
      }, 600); // 600ms debounce
    },
    [showToast]
  );

  // Handle Updates
  const updateSetting = <K extends keyof SettingsState>(
    key: K,
    value: SettingsState[K]
  ) => {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      scheduleDebouncedSave(next);
      return next;
    });
  };

  // Reset to Defaults
  const handleResetDefaults = () => {
    const defaults: SettingsState = {
      isolatedContainer: true,
      autoOpenPRs: false,
      strictInvariants: true,
    };
    setSettings(defaults);
    scheduleDebouncedSave(defaults);
    showToast("Restored default forensic settings", "success");
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-transparent">
      {/* Scrollable Container with Cockpit Pattern */}
      <main className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 select-none">
        <div className="w-full max-w-6xl mx-auto space-y-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/40">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="w-2 h-2 rounded-full bg-crimson animate-pulse" />
                <span className="text-[10px] font-mono tracking-widest uppercase text-muted-foreground">
                  SYSTEM CONFIGURATION
                </span>
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight text-foreground font-mono">
                Settings &amp; System Controls
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Configure autonomous sandbox verification parameters, test environments, and auto-PR policies.
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetDefaults}
              className="self-start sm:self-auto px-4 py-2 rounded-xl border border-border/80 hover:border-crimson/50 bg-secondary/50 hover:bg-secondary text-xs font-mono text-muted-foreground hover:text-foreground transition-all flex items-center gap-2 cursor-pointer shadow-sm"
            >
              <RotateCcw className="w-3.5 h-3.5 text-crimson" />
              <span>Reset Defaults</span>
            </button>
          </div>

          {/* Section: Sandbox & Autonomous PR Controls with Real Explanations */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-crimson" />
              <h2 className="text-base font-mono font-bold text-foreground">
                Sandbox &amp; Autonomous PR Controls
              </h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Configure strict verification thresholds, auto-PR policies, and sandbox container parameters.
            </p>

            <div className="space-y-3.5 pt-1">
              {/* Toggle 1: Isolated Container Verification */}
              <div className="p-5 rounded-2xl bg-card border border-border/60 shadow-md flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="p-2 rounded-xl bg-secondary border border-border/60 text-foreground mt-0.5">
                    <Terminal className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div>
                    <h3 className="text-xs font-mono font-bold text-foreground">
                      Isolated Container Verification (E2B Cloud Micro-VMs)
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      Check every changed file inside an isolated cloud micro-VM before it is staged or pushed. When off, Graft runs a faster in-memory syntax check instead.
                    </p>
                    <div className="mt-2 text-[11px] font-mono text-muted-foreground/80 bg-secondary/40 p-2.5 rounded-lg border border-border/40">
                      <span className="text-emerald-400 font-semibold">How it works: </span>
                      Graft starts a Linux micro-VM, writes the changed files into it, and runs a fixed check for the repository&apos;s ecosystem: a TypeScript parse and node --check for JS/TS, py_compile for Python, cargo check for Rust, or go vet for Go. It does not run your test suite.
                    </div>
                  </div>
                </div>

                {/* Toggle Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.isolatedContainer}
                  onClick={() => updateSetting("isolatedContainer", !settings.isolatedContainer)}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    settings.isolatedContainer ? "bg-crimson" : "bg-neutral-800"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      settings.isolatedContainer ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Toggle 2: Auto-Open PRs on Nightly Pass */}
              <div className="p-5 rounded-2xl bg-card border border-border/60 shadow-md flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="p-2 rounded-xl bg-secondary border border-border/60 text-foreground mt-0.5">
                    <GitPullRequest className="w-4 h-4 text-crimson" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-mono font-bold text-foreground">
                        Auto-Open Pull Requests on Nightly Pass
                      </h3>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                        settings.autoOpenPRs
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                          : "bg-secondary text-muted-foreground border-border/60"
                      }`}>
                        {settings.autoOpenPRs ? "Autonomous (Direct PR)" : "Staged (Human Review)"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      When disabled, all modernizations remain safely staged in PostgreSQL until you click &quot;Approve &amp; Push&quot;.
                    </p>
                    <div className="mt-2 text-[11px] font-mono text-muted-foreground/80 bg-secondary/40 p-2.5 rounded-lg border border-border/40">
                      <span className="text-crimson font-semibold">How it works: </span>
                      When active, nightly cron jobs that successfully pass sandbox verification immediately create a git branch and submit a GitHub Pull Request with the unified diff. When disabled, changes wait safely in your Staged Diffs queue.
                    </div>
                  </div>
                </div>

                {/* Toggle Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.autoOpenPRs}
                  onClick={() => updateSetting("autoOpenPRs", !settings.autoOpenPRs)}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    settings.autoOpenPRs ? "bg-crimson" : "bg-neutral-800"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      settings.autoOpenPRs ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Toggle 3: AI Command Runner & Multi-Ecosystem Invariant Gate */}
              <div className="p-5 rounded-2xl bg-card border border-border/60 shadow-md flex items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="p-2 rounded-xl bg-secondary border border-border/60 text-foreground mt-0.5">
                    <CheckCircle2 className="w-4 h-4 text-sky-400" />
                  </div>
                  <div>
                    <h3 className="text-xs font-mono font-bold text-foreground">
                      AI Command Runner &amp; Multi-Ecosystem Invariant Gate
                    </h3>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      Enforce zero compiler errors, syntax regressions, and broken test invariants before proposing patches.
                    </p>
                    <div className="mt-2 text-[11px] font-mono text-muted-foreground/80 bg-secondary/40 p-2.5 rounded-lg border border-border/40">
                      <span className="text-sky-400 font-semibold">How it works: </span>
                      Executes AI-selected verification commands (TypeScript/TSX compiler passes, Python byte-compilation, Cargo checks, or Go vet) inside E2B. If an error is detected, Graft initiates an autonomous 3-attempt AI self-healing repair cycle before staging.
                    </div>
                  </div>
                </div>

                {/* Toggle Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.strictInvariants}
                  onClick={() => updateSetting("strictInvariants", !settings.strictInvariants)}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    settings.strictInvariants ? "bg-crimson" : "bg-neutral-800"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      settings.strictInvariants ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Floating Bottom-Right Toast (Zero Layout Shifting) */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-3 duration-200 pointer-events-none">
          <div
            className={`px-4 py-3 rounded-xl shadow-2xl border text-xs font-mono flex items-center gap-2.5 backdrop-blur-md whitespace-nowrap min-w-max ${
              toastMessage.type === "success"
                ? "bg-emerald-950/95 border-emerald-500/50 text-emerald-200 shadow-emerald-950/60"
                : "bg-rose-950/95 border-rose-500/50 text-rose-200 shadow-rose-950/60"
            }`}
          >
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}
    </div>
  );
}
