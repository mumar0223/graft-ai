"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Clock,
  Calendar as CalendarIcon,
  FolderGit2,
  Save,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
} from "lucide-react";
import { format, addDays } from "date-fns";
import { PipelineStagesCard } from "./pipeline-stages-card";
import { CustomDropdown, type DropdownOption } from "@/components/ui/custom-dropdown";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { FloatingToast, type FloatingToastState } from "@/components/ui/floating-toast";

export interface RepositoryOption {
  id: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language?: string | null;
  scanEnabled: boolean;
  scanFrequency: string;
  scanHour: number;
  scanMinute?: number;
  scanSecond?: number;
  scanAmPm?: string;
  scanDayOfWeek?: string | null;
  scanDayOfMonth?: number | null;
  autoPauseAfterRun?: boolean;
  nextScanAt?: string | null;
}

interface AutomationsScheduleViewProps {
  repositories: RepositoryOption[];
  initialRepoId?: string;
}

const FREQUENCY_OPTIONS: DropdownOption[] = [
  {
    id: "nightly",
    label: "Everyday (Daily Sweep)",
    description: "Runs automatically at your specified exact time every day.",
  },
  {
    id: "weekly",
    label: "Every Week (Weekly Deep Audit)",
    description: "Select specific day of the week to run deep framework audit.",
  },
  {
    id: "monthly",
    label: "Every Month (Monthly Rollup)",
    description: "Select specific day of the month for major dependency rollup.",
  },
  {
    id: "custom",
    label: "Custom Interval (Every X Days)",
    description: "Specify any custom number of days (no fixed jumps).",
  },
  {
    id: "date",
    label: "One-Time Target Date (Calendar Picker)",
    description: "Run once on an exact future date & time with auto-pause.",
  },
  {
    id: "webhook",
    label: "On Push (Webhook Trigger)",
    description: "Triggers immediate sweep whenever commits hit default branch.",
  },
];

const DAYS_OF_WEEK: DropdownOption[] = [
  { id: "Monday", label: "Every Monday" },
  { id: "Tuesday", label: "Every Tuesday" },
  { id: "Wednesday", label: "Every Wednesday" },
  { id: "Thursday", label: "Every Thursday" },
  { id: "Friday", label: "Every Friday" },
  { id: "Saturday", label: "Every Saturday" },
  { id: "Sunday", label: "Every Sunday" },
];

const DAYS_OF_MONTH: DropdownOption[] = Array.from({ length: 31 }, (_, i) => ({
  id: String(i + 1),
  label: `${i + 1}${
    i + 1 === 1 || i + 1 === 21 || i + 1 === 31
      ? "st"
      : i + 1 === 2 || i + 1 === 22
      ? "nd"
      : i + 1 === 3 || i + 1 === 23
      ? "rd"
      : "th"
  } of every month`,
}));

export function AutomationsScheduleView({
  repositories,
  initialRepoId,
}: AutomationsScheduleViewProps) {
  const [selectedRepoId, setSelectedRepoId] = React.useState<string>(
    initialRepoId || repositories[0]?.id || ""
  );

  const selectedRepo =
    repositories.find((r) => r.id === selectedRepoId) || repositories[0];

  // Scheduling State
  const [scanEnabled, setScanEnabled] = React.useState<boolean>(
    selectedRepo?.scanEnabled ?? true
  );

  const [frequencyMode, setFrequencyMode] = React.useState<string>(() => {
    if (selectedRepo?.scanFrequency?.startsWith("custom_")) return "custom";
    if (selectedRepo?.scanFrequency?.startsWith("date_")) return "date";
    return selectedRepo?.scanFrequency || "nightly";
  });

  const [customDays, setCustomDays] = React.useState<number>(() => {
    if (selectedRepo?.scanFrequency?.startsWith("custom_")) {
      const parsed = parseInt(selectedRepo.scanFrequency.replace("custom_", ""), 10);
      return isNaN(parsed) ? 3 : parsed;
    }
    return 3;
  });

  const [targetDate, setTargetDate] = React.useState<string>(() => {
    if (selectedRepo?.scanFrequency?.startsWith("date_")) {
      return selectedRepo.scanFrequency.replace("date_", "");
    }
    return format(addDays(new Date(), 7), "yyyy-MM-dd");
  });

  const [dayOfWeek, setDayOfWeek] = React.useState<string>(
    selectedRepo?.scanDayOfWeek || "Sunday"
  );
  const [dayOfMonth, setDayOfMonth] = React.useState<string>(
    String(selectedRepo?.scanDayOfMonth || 1)
  );

  // Exact Time Inputs: Hours, Minutes, Seconds, AM/PM
  const [hour, setHour] = React.useState<number>(selectedRepo?.scanHour ?? 12);
  const [minute, setMinute] = React.useState<number>(selectedRepo?.scanMinute ?? 0);
  const [second, setSecond] = React.useState<number>(selectedRepo?.scanSecond ?? 0);
  const [amPm, setAmPm] = React.useState<"AM" | "PM">(
    (selectedRepo?.scanAmPm as "AM" | "PM") || "AM"
  );

  const [autoPauseAfterRun, setAutoPauseAfterRun] = React.useState<boolean>(
    selectedRepo?.autoPauseAfterRun ?? (frequencyMode === "date")
  );

  const [isSaving, setIsSaving] = React.useState(false);
  const [saveToast, setSaveToast] = React.useState<FloatingToastState | null>(null);
  const dismissSaveToast = React.useCallback(() => setSaveToast(null), []);
  // UTC instant of the saved run; null only for "On Push" repositories.
  const [savedNextScanAt, setSavedNextScanAt] = React.useState<string | null>(
    selectedRepo?.nextScanAt ?? null
  );

  // Sync state when selected repo changes
  React.useEffect(() => {
    if (!selectedRepo) return;
    setSavedNextScanAt(selectedRepo.nextScanAt ?? null);
    setScanEnabled(selectedRepo.scanEnabled);
    if (selectedRepo.scanFrequency?.startsWith("custom_")) {
      setFrequencyMode("custom");
      setCustomDays(parseInt(selectedRepo.scanFrequency.replace("custom_", ""), 10) || 3);
    } else if (selectedRepo.scanFrequency?.startsWith("date_")) {
      setFrequencyMode("date");
      setTargetDate(selectedRepo.scanFrequency.replace("date_", ""));
    } else {
      setFrequencyMode(selectedRepo.scanFrequency || "nightly");
    }
    setHour(selectedRepo.scanHour ?? 12);
    setMinute(selectedRepo.scanMinute ?? 0);
    setSecond(selectedRepo.scanSecond ?? 0);
    setAmPm((selectedRepo.scanAmPm as "AM" | "PM") || "AM");
    setDayOfWeek(selectedRepo.scanDayOfWeek || "Sunday");
    setDayOfMonth(String(selectedRepo.scanDayOfMonth || 1));
    setAutoPauseAfterRun(selectedRepo.autoPauseAfterRun ?? false);
  }, [selectedRepoId, selectedRepo]);

  // Save Schedule
  const handleSaveSchedule = async () => {
    if (!selectedRepo) return;
    setIsSaving(true);
    setSaveToast(null);

    let finalFrequency = frequencyMode;
    if (frequencyMode === "custom") {
      finalFrequency = `custom_${customDays}`;
    } else if (frequencyMode === "date") {
      finalFrequency = `date_${targetDate}`;
    }

    try {
      const res = await fetch(`/api/repositories/${selectedRepo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scanEnabled,
          scanFrequency: finalFrequency,
          scanHour: hour,
          scanMinute: minute,
          scanSecond: second,
          scanAmPm: amPm,
          scanDayOfWeek: dayOfWeek,
          scanDayOfMonth: parseInt(dayOfMonth, 10) || 1,
          autoPauseAfterRun,
          // Lets the server convert the local time above into one UTC instant.
          utcOffsetMinutes: new Date().getTimezoneOffset(),
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        schedule?: { nextScanAt: string | null; queued: boolean; message: string | null };
      };
      if (!res.ok) {
        setSaveToast({
          type: "ERROR",
          message: payload.error || "Failed to save schedule. Please try again.",
        });
        return;
      }
      setSavedNextScanAt(payload.schedule?.nextScanAt ?? null);
      setSaveToast({
        type: "SUCCESS",
        message:
          payload.schedule?.message || "Schedule saved. The next run is queued at the time shown below.",
      });
    } catch {
      setSaveToast({ type: "ERROR", message: "Failed to save schedule. Please try again." });
    } finally {
      setIsSaving(false);
    }
  };

  // Convert repositories to options for CustomDropdown
  const repoOptions: DropdownOption[] = repositories.map((r) => ({
    id: r.id,
    label: r.name,
    description: r.fullName,
    icon: <FolderGit2 className="h-4 w-4" />,
    badge: r.language || "TypeScript",
  }));

  // Formatted Time String: e.g. "06:32:00 PM"
  const formattedTime = `${String(hour).padStart(2, "0")}:${String(minute).padStart(
    2,
    "0"
  )}:${String(second).padStart(2, "0")} ${amPm}`;

  const nextRunFormatted = React.useMemo(() => {
    if (!scanEnabled) return "Automated sweeps paused";
    if (frequencyMode === "webhook") return "Triggers on next push to default branch";
    if (frequencyMode === "date") {
      return `Target date: ${targetDate} at ${formattedTime}${
        autoPauseAfterRun ? " (will auto-pause after run)" : ""
      }`;
    }
    if (frequencyMode === "weekly") {
      return `Every ${dayOfWeek} at ${formattedTime}`;
    }
    if (frequencyMode === "monthly") {
      return `Every month on day ${dayOfMonth} at ${formattedTime}`;
    }
    if (frequencyMode === "custom") {
      return `Recur every ${customDays} days at ${formattedTime}`;
    }
    return `Everyday at ${formattedTime}`;
  }, [scanEnabled, frequencyMode, targetDate, dayOfWeek, dayOfMonth, customDays, formattedTime, autoPauseAfterRun]);

  return (
    <div className="flex-1 overflow-y-auto px-6 lg:px-10 py-8 select-none bg-transparent">
      <div className="w-full max-w-7xl mx-auto space-y-6">
        {/* Top Header & Back Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1">
            <Link
              href="/dashboard/automations"
              className="inline-flex items-center gap-1.5 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors mb-2"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Automations</span>
            </Link>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-crimson shadow-crimson-glow" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-crimson">
                Scheduling &amp; Timing Settings
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground font-mono">
              Automated Modernization Policy
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground font-sans">
              Configure precise execution timing, custom intervals, and recurring AST sweeps.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSaveSchedule}
              disabled={isSaving}
              className="cursor-pointer inline-flex items-center gap-2 rounded-xl border border-crimson bg-crimson px-4 py-2.5 text-xs font-bold text-white shadow-crimson-glow transition-all hover:bg-crimson/90 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{isSaving ? "Saving..." : "Save Policy"}</span>
            </button>
          </div>
        </div>

        {/* Save feedback floats over the page so the form never shifts */}
        <FloatingToast toast={saveToast} onDismiss={dismissSaveToast} />

        {/* 2-COLUMN LAYOUT: Left is Policy Form, Right is Real 5-Stage Pipeline Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* ========================================================= */}
          {/* LEFT COLUMN: Repository Selector & Scheduling Settings */}
          {/* ========================================================= */}
          <div className="lg:col-span-7 space-y-6">
            {/* 1. Target Repository Picker (Searchable Custom Dropdown, Zero Card Expansion) */}
            <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-border/60">
                <span className="text-xs font-bold text-foreground uppercase tracking-wider font-mono">
                  Target Repository
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {repositories.length} connected
                </span>
              </div>

              <CustomDropdown
                options={repoOptions}
                value={selectedRepoId}
                onChange={(newId) => setSelectedRepoId(newId)}
                searchable={true}
                searchPlaceholder="Search connected repositories by name or owner..."
              />
            </div>

            {/* 2. Scheduling Policy Configuration Card */}
            <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-6 shadow-xl space-y-6">
              {/* Header & Master Toggle */}
              <div className="flex items-center justify-between pb-4 border-b border-border/60">
                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-foreground font-mono">Modernization Execution Policy</h3>
                  <p className="text-xs text-muted-foreground">
                    Control automatic trigger cadence for AST sweeps and resurrection PRs.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-medium text-muted-foreground">
                    {scanEnabled ? "Automations Active" : "Automations Paused"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setScanEnabled(!scanEnabled)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      scanEnabled ? "bg-crimson" : "bg-neutral-800"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                        scanEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Frequency Selector with CustomDropdown (Zero Card Expansion) */}
              <div className="space-y-2">
                <label className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground block">
                  Scan Frequency &amp; Recurrence Mode
                </label>

                <CustomDropdown
                  options={FREQUENCY_OPTIONS}
                  value={frequencyMode}
                  onChange={(val) => setFrequencyMode(val)}
                  searchable={false}
                />

                {/* Conditional Field: Weekly -> Day of the Week Selector */}
                {frequencyMode === "weekly" && (
                  <div className="mt-3 p-3.5 rounded-xl border border-border/60 bg-secondary/50 space-y-2 animate-in fade-in duration-200">
                    <span className="text-[11px] font-mono text-foreground block">
                      Select Day of the Week to Audit:
                    </span>
                    <CustomDropdown
                      options={DAYS_OF_WEEK}
                      value={dayOfWeek}
                      onChange={(val) => setDayOfWeek(val)}
                      searchable={false}
                    />
                  </div>
                )}

                {/* Conditional Field: Monthly -> Day of the Month Selector */}
                {frequencyMode === "monthly" && (
                  <div className="mt-3 p-3.5 rounded-xl border border-border/60 bg-secondary/50 space-y-2 animate-in fade-in duration-200">
                    <span className="text-[11px] font-mono text-foreground block">
                      Select Day of the Month to Audit:
                    </span>
                    <CustomDropdown
                      options={DAYS_OF_MONTH}
                      value={dayOfMonth}
                      onChange={(val) => setDayOfMonth(val)}
                      searchable={false}
                    />
                  </div>
                )}

                {/* Conditional Field: Custom Interval -> Exact Days Input (No Fixed Jumps) */}
                {frequencyMode === "custom" && (
                  <div className="mt-3 p-3.5 rounded-xl border border-border/60 bg-secondary/50 space-y-2 animate-in fade-in duration-200">
                    <span className="text-[11px] font-mono text-foreground block">
                      Recur Every (Exact Number of Days):
                    </span>
                    <div className="flex items-center gap-3">
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={customDays}
                        onChange={(e) => setCustomDays(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className="w-32 h-10 rounded-lg border border-border/80 bg-card/75 px-3 font-mono text-sm text-foreground focus:border-crimson focus:outline-none"
                      />
                      <span className="text-xs font-mono text-muted-foreground">days interval</span>
                    </div>
                  </div>
                )}

                {/* Conditional Field: Target Calendar Date + Auto-Pause Toggle */}
                {frequencyMode === "date" && (
                  <div className="mt-3 p-3.5 rounded-xl border border-border/60 bg-secondary/50 space-y-4 animate-in fade-in duration-200">
                    <div className="space-y-2">
                      <span className="text-[11px] font-mono text-foreground block">
                        Target Calendar Date:
                      </span>
                      <Popover>
                        <PopoverTrigger
                          type="button"
                          className="inline-flex items-center gap-2 h-10 px-3.5 rounded-lg border border-border/80 bg-card/75 text-xs font-mono text-foreground hover:border-crimson/50 cursor-pointer"
                        >
                          <CalendarIcon className="h-4 w-4 text-crimson" />
                          <span>{targetDate}</span>
                        </PopoverTrigger>
                        <PopoverContent
                          align="start"
                          className="p-0 border border-border/80 bg-card rounded-xl shadow-2xl z-50"
                        >
                          <Calendar
                            mode="single"
                            selected={new Date(targetDate)}
                            onSelect={(day) => {
                              if (day) setTargetDate(format(day, "yyyy-MM-dd"));
                            }}
                            className="bg-card text-foreground"
                          />
                        </PopoverContent>
                      </Popover>
                    </div>

                    {/* Auto-pause after run toggle */}
                    <div className="flex items-center justify-between pt-2 border-t border-border/60">
                      <div className="space-y-0.5">
                        <span className="text-xs font-mono font-bold text-foreground block">
                          Auto-Pause After Execution
                        </span>
                        <span className="text-[10.5px] text-muted-foreground block">
                          Automatically pause automations once this one-time sweep completes.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAutoPauseAfterRun(!autoPauseAfterRun)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                          autoPauseAfterRun ? "bg-crimson" : "bg-neutral-800"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                            autoPauseAfterRun ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Exact Custom Time Fields (Hour, Minute, Second, AM/PM) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-mono font-bold uppercase tracking-wider text-muted-foreground block">
                    Exact Execution Time
                  </label>
                  <span className="text-xs font-mono font-bold text-crimson px-2.5 py-0.5 rounded-md border border-crimson/30 bg-crimson/10">
                    {formattedTime}
                  </span>
                </div>

                <div className="p-4 rounded-xl border border-border/60 bg-secondary/40 space-y-3">
                  <div className="grid grid-cols-4 gap-3 items-end">
                    {/* Hour (1 - 12) */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono text-muted-foreground uppercase">Hour (1-12)</span>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        value={hour}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setHour(isNaN(val) ? 1 : Math.min(12, Math.max(1, val)));
                        }}
                        className="w-full h-10 rounded-lg border border-border/80 bg-card/75 px-3 font-mono text-sm text-center text-foreground focus:border-crimson focus:outline-none"
                      />
                    </div>

                    {/* Minute (00 - 59) */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono text-muted-foreground uppercase">Minute (0-59)</span>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={minute}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setMinute(isNaN(val) ? 0 : Math.min(59, Math.max(0, val)));
                        }}
                        className="w-full h-10 rounded-lg border border-border/80 bg-card/75 px-3 font-mono text-sm text-center text-foreground focus:border-crimson focus:outline-none"
                      />
                    </div>

                    {/* Second (00 - 59) */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono text-muted-foreground uppercase">Second (0-59)</span>
                      <input
                        type="number"
                        min={0}
                        max={59}
                        value={second}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setSecond(isNaN(val) ? 0 : Math.min(59, Math.max(0, val)));
                        }}
                        className="w-full h-10 rounded-lg border border-border/80 bg-card/75 px-3 font-mono text-sm text-center text-foreground focus:border-crimson focus:outline-none"
                      />
                    </div>

                    {/* AM / PM Toggle */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-mono text-muted-foreground uppercase">Period</span>
                      <div className="grid grid-cols-2 gap-1 h-10 p-1 rounded-lg border border-border/80 bg-card/75">
                        <button
                          type="button"
                          onClick={() => setAmPm("AM")}
                          className={`cursor-pointer rounded font-mono text-xs font-bold transition-all ${
                            amPm === "AM"
                              ? "bg-crimson text-white shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          AM
                        </button>
                        <button
                          type="button"
                          onClick={() => setAmPm("PM")}
                          className={`cursor-pointer rounded font-mono text-xs font-bold transition-all ${
                            amPm === "PM"
                              ? "bg-crimson text-white shadow-sm"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          PM
                        </button>
                      </div>
                    </div>
                  </div>
                  <p className="text-[10.5px] text-muted-foreground font-sans">
                    Exact execution precision down to seconds. Saved schedule will recur daily or weekly at this exact second.
                  </p>
                </div>
              </div>

              {/* Dynamic Next Run Badge */}
              <div className="p-3.5 rounded-xl border border-border/60 bg-secondary/40 flex items-center justify-between text-xs font-mono">
                <span className="text-muted-foreground">Next Calculated Run:</span>
                <span className="text-emerald-400 font-bold">{nextRunFormatted}</span>
              </div>

              {/* Saved schedule state from the server (UTC instant shown in local time) */}
              <div className="p-3.5 rounded-xl border border-border/60 bg-secondary/20 flex items-center justify-between gap-3 text-xs font-mono">
                <span className="text-muted-foreground">Saved Schedule:</span>
                <span className="text-foreground font-semibold text-right" suppressHydrationWarning>
                  {savedNextScanAt
                    ? `${scanEnabled ? "Next run" : "Paused, next run"} ${new Date(savedNextScanAt).toLocaleString()}`
                    : frequencyMode === "webhook"
                      ? "Sweeps on every push to the default branch"
                      : "No timed run saved yet. Save to schedule it."}
                </span>
              </div>
            </div>
          </div>

          {/* ========================================================= */}
          {/* RIGHT COLUMN: Sticky Real 5-Stage Pipeline Card */}
          {/* ========================================================= */}
          <div className="lg:col-span-5">
            {selectedRepo && (
              <PipelineStagesCard
                key={selectedRepo.id}
                selectedRepo={selectedRepo}
                fullPageViewUrl={`/dashboard/automations/pipeline?repo=${selectedRepo.id}`}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
