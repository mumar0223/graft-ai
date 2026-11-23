/**
 * Pure per-repository schedule math. Every result is a single UTC instant.
 *
 * The user's chosen wall-clock time is converted to UTC with the browser's
 * `Date.getTimezoneOffset()` value (minutes to add to local time to get UTC,
 * e.g. -330 for India). No timezone name is stored: daily, weekly, and
 * every-N-days runs advance by fixed UTC durations, and monthly runs are
 * computed on the user's local calendar using the same offset.
 */

export interface RepositoryScheduleFields {
  scanFrequency: string;
  scanHour: number;
  scanMinute: number;
  scanSecond: number;
  scanAmPm: string;
  scanDayOfWeek: string | null;
  scanDayOfMonth: number | null;
}

export type ParsedFrequency =
  | { kind: "daily" }
  | { kind: "weekly" }
  | { kind: "monthly" }
  | { kind: "every_n_days"; days: number }
  | { kind: "one_time"; year: number; month: number; day: number }
  | { kind: "webhook" };

const DAY_MS = 24 * 60 * 60 * 1000;
/** A run must start at least this far in the future to be scheduled. */
const MIN_LEAD_MS = 30_000;
const MAX_CUSTOM_DAYS = 365;

const DAY_INDEX: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

/** Accepts a `getTimezoneOffset()` value; returns null when it is not a real offset. */
export function normalizeUtcOffsetMinutes(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw) || !Number.isInteger(raw)) return null;
  if (raw < -840 || raw > 720) return null;
  return raw;
}

export function parseScanFrequency(frequency: string): ParsedFrequency | null {
  const value = (frequency || "").trim().toLowerCase();
  if (value === "nightly" || value === "daily") return { kind: "daily" };
  if (value === "weekly") return { kind: "weekly" };
  if (value === "monthly") return { kind: "monthly" };
  if (value === "webhook") return { kind: "webhook" };
  const custom = /^custom_(\d{1,3})$/.exec(value);
  if (custom) {
    const days = Number(custom[1]);
    return days >= 1 && days <= MAX_CUSTOM_DAYS ? { kind: "every_n_days", days } : null;
  }
  const date = /^date_(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (date) {
    const year = Number(date[1]);
    const month = Number(date[2]);
    const day = Number(date[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return { kind: "one_time", year, month, day };
  }
  return null;
}

/** Validates the user-entered time fields. Returns an error message or null. */
export function validateScheduleFields(fields: RepositoryScheduleFields): string | null {
  if (!parseScanFrequency(fields.scanFrequency)) return "Unsupported scan frequency.";
  if (!Number.isInteger(fields.scanHour) || fields.scanHour < 1 || fields.scanHour > 12) {
    return "Hour must be between 1 and 12.";
  }
  if (!Number.isInteger(fields.scanMinute) || fields.scanMinute < 0 || fields.scanMinute > 59) {
    return "Minute must be between 0 and 59.";
  }
  if (!Number.isInteger(fields.scanSecond) || fields.scanSecond < 0 || fields.scanSecond > 59) {
    return "Second must be between 0 and 59.";
  }
  if (fields.scanAmPm !== "AM" && fields.scanAmPm !== "PM") return "AM/PM must be AM or PM.";
  if (
    fields.scanDayOfMonth !== null &&
    (!Number.isInteger(fields.scanDayOfMonth) || fields.scanDayOfMonth < 1 || fields.scanDayOfMonth > 31)
  ) {
    return "Day of month must be between 1 and 31.";
  }
  if (fields.scanDayOfWeek !== null && !(fields.scanDayOfWeek.toLowerCase() in DAY_INDEX)) {
    return "Day of week is not recognized.";
  }
  return null;
}

function to24Hour(hour12: number, amPm: string): number {
  const h = Math.min(Math.max(Math.trunc(hour12), 1), 12) % 12;
  return amPm === "PM" ? h + 12 : h;
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

/**
 * Recovers the save-time UTC offset from a stored UTC instant and the local
 * wall-clock fields. Used when a chain continues without an offset in hand.
 * Exact for offsets between UTC-12 and UTC+12.
 */
export function deriveUtcOffsetMinutes(instant: Date, fields: RepositoryScheduleFields): number {
  const localMinutes = to24Hour(fields.scanHour, fields.scanAmPm) * 60 + fields.scanMinute;
  const utcMinutes = instant.getUTCHours() * 60 + instant.getUTCMinutes();
  let diff = (((utcMinutes - localMinutes) % 1440) + 1440) % 1440;
  if (diff > 720) diff -= 1440;
  return diff;
}

/**
 * Returns the next UTC instant at which the repository should be swept, or
 * null when the schedule has no future timed run (webhook mode or a one-time
 * date that has passed).
 *
 * `previous` is the instant of the run that just fired. It anchors every-N-days
 * schedules so they keep their cadence.
 */
export function computeNextScanAt(
  fields: RepositoryScheduleFields,
  opts: { utcOffsetMinutes: number; now?: Date; previous?: Date | null },
): Date | null {
  const parsed = parseScanFrequency(fields.scanFrequency);
  if (!parsed || parsed.kind === "webhook") return null;

  const offset = opts.utcOffsetMinutes;
  const nowMs = (opts.now ?? new Date()).getTime();
  const threshold = nowMs + MIN_LEAD_MS;
  const h24 = to24Hour(fields.scanHour, fields.scanAmPm);
  const minute = fields.scanMinute;
  const second = fields.scanSecond;

  // Local wall-clock "now", read through getUTC* accessors.
  const localNow = new Date(nowMs - offset * 60_000);
  const y = localNow.getUTCFullYear();
  const m = localNow.getUTCMonth();
  const d = localNow.getUTCDate();
  const dow = localNow.getUTCDay();

  // Date.UTC normalizes overflowing days and months.
  const at = (yy: number, mm: number, dd: number): number =>
    Date.UTC(yy, mm, dd, h24, minute, second) + offset * 60_000;

  switch (parsed.kind) {
    case "daily": {
      const today = at(y, m, d);
      return new Date(today > threshold ? today : at(y, m, d + 1));
    }
    case "weekly": {
      const target = DAY_INDEX[(fields.scanDayOfWeek || "sunday").toLowerCase()] ?? 0;
      const ahead = (target - dow + 7) % 7;
      const candidate = at(y, m, d + ahead);
      return new Date(candidate > threshold ? candidate : at(y, m, d + ahead + 7));
    }
    case "monthly": {
      const dom = fields.scanDayOfMonth ?? 1;
      for (let k = 0; k < 3; k++) {
        const monthIndex = m + k;
        const yy = y + Math.floor(monthIndex / 12);
        const mm = ((monthIndex % 12) + 12) % 12;
        const candidate = at(yy, mm, Math.min(dom, daysInMonth(yy, mm)));
        if (candidate > threshold) return new Date(candidate);
      }
      return null;
    }
    case "every_n_days": {
      const step = parsed.days * DAY_MS;
      if (opts.previous) {
        let next = opts.previous.getTime() + step;
        // Catch up after missed runs without firing a backlog.
        if (next <= threshold) {
          next += Math.ceil((threshold - next) / step) * step;
          if (next <= threshold) next += step;
        }
        return new Date(next);
      }
      const today = at(y, m, d);
      return new Date(today > threshold ? today : at(y, m, d + 1));
    }
    case "one_time": {
      const candidate = at(parsed.year, parsed.month - 1, parsed.day);
      return candidate > threshold ? new Date(candidate) : null;
    }
  }
}

/** True when the schedule repeats; false for one-time dates and webhook mode. */
export function isRecurringFrequency(frequency: string): boolean {
  const parsed = parseScanFrequency(frequency);
  return Boolean(parsed && parsed.kind !== "one_time" && parsed.kind !== "webhook");
}
