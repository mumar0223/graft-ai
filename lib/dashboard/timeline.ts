/**
 * Day-bucketing for dashboard activity. The server sends raw event timestamps and
 * the browser groups them by its own local day, so a run at 2:00 AM in India lands
 * on the right day instead of the previous UTC day.
 */

export interface DashboardActivityEvents {
  sweeps: Array<{ t: number; outcome: "success" | "failed" }>;
  flagged: number[];
  resolved: number[];
  prs: number[];
}

export interface DashboardTimelinePoint {
  dateKey: string;
  label: string;
  sweepsCompleted: number;
  sweepsFailed: number;
  findingsFlagged: number;
  findingsResolved: number;
  prsOpened: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** `tzOffsetMinutes` uses the sign of `Date.prototype.getTimezoneOffset()` (India = -330). */
function localDayKey(ms: number, tzOffsetMinutes: number): string {
  return new Date(ms - tzOffsetMinutes * 60_000).toISOString().slice(0, 10);
}

export function buildTimeline(
  events: DashboardActivityEvents,
  nowMs: number,
  tzOffsetMinutes: number,
  days = 14
): DashboardTimelinePoint[] {
  const points = new Map<string, DashboardTimelinePoint>();
  const todayKey = localDayKey(nowMs, tzOffsetMinutes);
  const todayMidnightUtc = new Date(`${todayKey}T00:00:00Z`).getTime();

  for (let i = days - 1; i >= 0; i--) {
    const dayMs = todayMidnightUtc - i * DAY_MS;
    const dateKey = new Date(dayMs).toISOString().slice(0, 10);
    points.set(dateKey, {
      dateKey,
      label: new Date(dayMs).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }),
      sweepsCompleted: 0,
      sweepsFailed: 0,
      findingsFlagged: 0,
      findingsResolved: 0,
      prsOpened: 0,
    });
  }

  for (const sweep of events.sweeps) {
    const point = points.get(localDayKey(sweep.t, tzOffsetMinutes));
    if (!point) continue;
    if (sweep.outcome === "success") point.sweepsCompleted++;
    else point.sweepsFailed++;
  }
  for (const t of events.flagged) {
    const point = points.get(localDayKey(t, tzOffsetMinutes));
    if (point) point.findingsFlagged++;
  }
  for (const t of events.resolved) {
    const point = points.get(localDayKey(t, tzOffsetMinutes));
    if (point) point.findingsResolved++;
  }
  for (const t of events.prs) {
    const point = points.get(localDayKey(t, tzOffsetMinutes));
    if (point) point.prsOpened++;
  }

  return Array.from(points.values());
}
