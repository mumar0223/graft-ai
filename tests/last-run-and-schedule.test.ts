import { describe, expect, it } from "vitest";
import {
  formatRunAge,
  formatRunTrigger,
  getRunStatusChip,
  pickNewerRun,
  type LastRunSummary,
} from "@/lib/automation/last-run";
import { computeNextScanAt, type RepositoryScheduleFields } from "@/lib/automation/schedule";

const T0 = Date.UTC(2026, 10, 25, 12, 0, 0);
const iso = (ms: number) => new Date(ms).toISOString();

describe("formatRunAge", () => {
  it("formats fixed differences", () => {
    expect(formatRunAge(iso(T0), T0 + 30_000)).toBe("just now");
    expect(formatRunAge(iso(T0), T0 + 5 * 60_000)).toBe("5m ago");
    expect(formatRunAge(iso(T0), T0 + 3 * 3_600_000)).toBe("3h ago");
    expect(formatRunAge(iso(T0), T0 + 2 * 86_400_000)).toBe("2d ago");
    expect(formatRunAge(iso(T0), T0 + 65 * 86_400_000)).toBe("2mo ago");
    expect(formatRunAge(iso(T0), T0 + 400 * 86_400_000)).toBe("1y ago");
  });

  it("treats a start time ahead of the clock as just now", () => {
    expect(formatRunAge(iso(T0 + 10_000), T0)).toBe("just now");
  });

  it("returns an empty string for an invalid timestamp", () => {
    expect(formatRunAge("not-a-date", T0)).toBe("");
  });
});

describe("formatRunTrigger and getRunStatusChip", () => {
  it("labels every trigger source", () => {
    expect(formatRunTrigger("MANUAL")).toBe("Manual");
    expect(formatRunTrigger("CRON")).toBe("Scheduled");
    expect(formatRunTrigger("WEBHOOK")).toBe("On Push");
    expect(formatRunTrigger("STUDIO_AI")).toBe("Agent Studio");
    expect(formatRunTrigger(null)).toBe("Manual");
  });

  it("maps every run status to a chip", () => {
    expect(getRunStatusChip("RUNNING").label).toBe("Running");
    expect(getRunStatusChip("QUEUED").label).toBe("Running");
    expect(getRunStatusChip("COMPLETED").label).toBe("PR Opened");
    expect(getRunStatusChip("STAGED").label).toBe("Staged");
    expect(getRunStatusChip("FAILED").label).toBe("Failed");
  });
});

describe("pickNewerRun", () => {
  const run = (id: string, ms: number): LastRunSummary => ({
    id,
    status: "COMPLETED",
    triggeredBy: "MANUAL",
    startedAt: iso(ms),
  });

  it("handles null on either side", () => {
    expect(pickNewerRun(null, null)).toBeNull();
    expect(pickNewerRun(run("a", T0), null)?.id).toBe("a");
    expect(pickNewerRun(null, run("b", T0))?.id).toBe("b");
  });

  it("keeps the run that started later and prefers the live copy on ties", () => {
    expect(pickNewerRun(run("old", T0), run("new", T0 + 1))?.id).toBe("new");
    expect(pickNewerRun(run("new", T0 + 1), run("old", T0))?.id).toBe("new");
    expect(pickNewerRun(run("server", T0), run("live", T0))?.id).toBe("live");
  });
});

describe("computeNextScanAt", () => {
  const daily: RepositoryScheduleFields = {
    scanFrequency: "nightly",
    scanHour: 12,
    scanMinute: 0,
    scanSecond: 0,
    scanAmPm: "AM",
    scanDayOfWeek: "Sunday",
    scanDayOfMonth: 1,
  };

  it("stores 12:00 AM India time as 18:30 UTC the previous day", () => {
    const now = new Date(Date.UTC(2026, 10, 25, 10, 0, 0)); // 15:30 in India
    const next = computeNextScanAt(daily, { utcOffsetMinutes: -330, now });
    expect(next?.toISOString()).toBe("2026-11-25T18:30:00.000Z");
  });

  it("rolls to tomorrow when today's time has passed (UTC-5)", () => {
    const now = new Date(Date.UTC(2026, 10, 25, 12, 0, 0)); // 07:00 local
    const next = computeNextScanAt({ ...daily, scanHour: 6 }, { utcOffsetMinutes: 300, now });
    expect(next?.toISOString()).toBe("2026-11-26T11:00:00.000Z");
  });

  it("clamps monthly day 31 to the last day of a short month", () => {
    const now = new Date(Date.UTC(2027, 1, 2, 0, 0, 0));
    const next = computeNextScanAt(
      { ...daily, scanFrequency: "monthly", scanDayOfMonth: 31 },
      { utcOffsetMinutes: 0, now }
    );
    expect(next?.toISOString()).toBe("2027-02-28T00:00:00.000Z");
  });

  it("returns null for On Push and for a one-time date in the past", () => {
    const now = new Date(Date.UTC(2026, 10, 25));
    expect(computeNextScanAt({ ...daily, scanFrequency: "webhook" }, { utcOffsetMinutes: 0, now })).toBeNull();
    expect(
      computeNextScanAt({ ...daily, scanFrequency: "date_2026-01-01" }, { utcOffsetMinutes: 0, now })
    ).toBeNull();
  });
});
