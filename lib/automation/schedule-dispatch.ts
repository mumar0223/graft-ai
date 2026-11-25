import { prisma } from "@/lib/prisma";
import { inngest } from "@/lib/inngest/client";
import {
  computeNextScanAt,
  deriveUtcOffsetMinutes,
  type RepositoryScheduleFields,
} from "./schedule";

export const SCHEDULED_SWEEP_EVENT = "repository/scheduled.sweep" as const;

export interface ScheduleSyncResult {
  /** UTC instant of the next timed run; null means the repo uses the default midnight cron. */
  nextScanAt: Date | null;
  /** True when a delayed Inngest event is holding the next run. */
  queued: boolean;
  message?: string;
}

/** Stable event ID per repository occurrence; Inngest drops duplicates within 24 hours. */
export function scheduledSweepEventId(repositoryId: string, scheduledForMs: number): string {
  return `sched-${repositoryId}-${scheduledForMs}`;
}

/**
 * Sends one delayed event that Inngest holds until `scheduledFor`. Nothing runs
 * while the event waits, so there is no polling.
 */
export async function queueScheduledSweep(opts: {
  repositoryId: string;
  scheduledFor: Date;
  utcOffsetMinutes: number;
}): Promise<boolean> {
  const scheduledForMs = opts.scheduledFor.getTime();
  try {
    await inngest.send({
      id: scheduledSweepEventId(opts.repositoryId, scheduledForMs),
      name: SCHEDULED_SWEEP_EVENT,
      data: {
        repositoryId: opts.repositoryId,
        scheduledFor: scheduledForMs,
        utcOffsetMinutes: opts.utcOffsetMinutes,
      },
      ts: scheduledForMs,
    });
    return true;
  } catch {
    console.warn("[Schedule] Could not queue scheduled sweep; the nightly cron will re-queue it.");
    return false;
  }
}

function toFields(repo: {
  scanFrequency: string;
  scanHour: number;
  scanMinute: number;
  scanSecond: number;
  scanAmPm: string;
  scanDayOfWeek: string | null;
  scanDayOfMonth: number | null;
}): RepositoryScheduleFields {
  return {
    scanFrequency: repo.scanFrequency,
    scanHour: repo.scanHour,
    scanMinute: repo.scanMinute,
    scanSecond: repo.scanSecond,
    scanAmPm: repo.scanAmPm,
    scanDayOfWeek: repo.scanDayOfWeek,
    scanDayOfMonth: repo.scanDayOfMonth,
  };
}

/**
 * Recomputes and queues a repository's one schedule after its fields change.
 * Every repository has exactly one schedule (default: daily at 12:00 AM, the
 * user's local time) and its own delayed event; nothing else scans it.
 *
 * - `mode: "save"`: a schedule was saved (on connect or from the schedule page).
 *   Timed modes get `nextScanAt` and one delayed event; webhook mode clears
 *   `nextScanAt` because it sweeps on push instead.
 * - `mode: "toggle"`: only `scanEnabled` changed. A re-enabled timed schedule is
 *   re-queued; a paused one keeps `nextScanAt` and its alarm exits on fire.
 */
export async function syncRepositorySchedule(opts: {
  repositoryId: string;
  userId: string;
  mode: "save" | "toggle";
  utcOffsetMinutes: number | null;
}): Promise<ScheduleSyncResult> {
  const repo = await prisma.repository.findFirst({
    where: { id: opts.repositoryId, userId: opts.userId },
    select: {
      id: true,
      scanEnabled: true,
      scanFrequency: true,
      scanHour: true,
      scanMinute: true,
      scanSecond: true,
      scanAmPm: true,
      scanDayOfWeek: true,
      scanDayOfMonth: true,
      nextScanAt: true,
    },
  });
  if (!repo) return { nextScanAt: null, queued: false, message: "Repository not found." };

  const fields = toFields(repo);

  if (opts.mode === "toggle") {
    if (!repo.scanEnabled || !repo.nextScanAt) {
      return { nextScanAt: repo.nextScanAt, queued: false };
    }
  }

  const offset =
    opts.utcOffsetMinutes ??
    (repo.nextScanAt ? deriveUtcOffsetMinutes(repo.nextScanAt, fields) : 0);
  const next = computeNextScanAt(fields, { utcOffsetMinutes: offset });

  await prisma.repository.update({
    where: { id: repo.id },
    data: { nextScanAt: next },
    select: { id: true },
  });

  if (!next) {
    return {
      nextScanAt: null,
      queued: false,
      message: "No timed run: this repository sweeps on every push to its default branch.",
    };
  }
  if (!repo.scanEnabled) {
    return { nextScanAt: next, queued: false, message: "Schedule saved while paused; it resumes when enabled." };
  }

  const queued = await queueScheduledSweep({
    repositoryId: repo.id,
    scheduledFor: next,
    utcOffsetMinutes: offset,
  });
  return {
    nextScanAt: next,
    queued,
    message: queued
      ? undefined
      : "Schedule saved, but the background worker is offline. The nightly keeper will re-arm it.",
  };
}
