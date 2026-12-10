/**
 * Progress analytics (Progress Service GraphQL API, docs/api/progress-graphql.md).
 * Units from the API: metres, seconds, seconds per km; null = not available.
 */

export type SyncState = "synchronized" | "catching_up" | "incomplete" | "stalled" | "unknown";

export interface WeekVolume {
  weekStart: string;
  runCount: number;
  activeDays: number;
  distanceM: number;
  movingDurationS: number;
  elapsedDurationS: number;
  averagePaceSPerKm: number | null;
  paceElapsedRuns: number;
  plannedWorkouts: number;
  plannedDistanceM: number;
  completedWorkouts: number;
}

export interface PacePoint {
  periodStart: string;
  averagePaceSPerKm: number | null;
  distanceM: number;
  runCount: number;
  paceElapsedRuns: number;
}

export interface Adherence {
  eligibleWorkouts: number;
  completedWorkouts: number;
  missedWorkouts: number;
  manuallyCompleted: number;
  completedWithActivity: number;
  adherencePct: number | null;
  plannedDistanceM: number;
  completedDistanceM: number;
  upcomingWorkouts: number;
  definition: string;
}

export interface WeekComparison {
  weekStart: string;
  plannedDistanceM: number;
  actualDistanceM: number;
  plannedWorkouts: number;
  eligibleWorkouts: number;
  completedWorkouts: number;
  completedAsPlanned: number;
  completedDifferentDistance: number;
  missedWorkouts: number;
  unplannedRuns: number;
  completionPct: number | null;
}

export interface Frequency {
  weeks: number;
  runs: number;
  activeDays: number;
  averageRunsPerWeek: number;
  weeksWithRuns: number;
  currentStreakWeeks: number;
}

export interface RunSummary {
  activityId: string;
  localDate: string;
  activityType: string;
  distanceM: number;
  movingDurationS: number | null;
  elapsedDurationS: number | null;
  paceSPerKm: number | null;
  paceBasis: "moving" | "elapsed" | null;
  averageHeartRate: number | null;
  matchedWorkoutType: string | null;
}

export interface SyncStatus {
  state: SyncState;
  message: string;
  lastProcessedAt: string | null;
  lastRebuiltAt: string | null;
  pendingEvents: number | null;
  waitingPlanEvents: number;
  failedEvents: number;
}

export interface Overview {
  today: string;
  timeZone: string;
  hasData: boolean;
  thisWeek: WeekVolume;
  previousWeek: WeekVolume;
  distanceChangePct: number | null;
  adherenceLast4Weeks: Adherence;
  sync: SyncStatus;
}

export interface ProgressDashboard {
  progressOverview: Overview;
  weeklyProgress: WeekVolume[];
  paceTrend: PacePoint[];
  trainingAdherence: Adherence;
  plannedVsActual: WeekComparison[];
  runningFrequency: Frequency;
  activities: { total: number; items: RunSummary[] };
}

// ------------------------------------------------------------------------------ ranges
export type RangePreset = "4w" | "8w" | "3m" | "custom";

export const RANGE_PRESETS: { value: RangePreset; label: string }[] = [
  { value: "4w", label: "Last 4 weeks" },
  { value: "8w", label: "Last 8 weeks" },
  { value: "3m", label: "Last 3 months" },
  { value: "custom", label: "Custom" },
];

/** Same limit as the server (GRAPHQL_MAX_RANGE_DAYS). */
export const MAX_RANGE_DAYS = 731;

export interface DateRange {
  from: string;
  to: string;
}

/** Local calendar date as YYYY-MM-DD (never UTC: "today" is the runner's day). */
export function isoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Monday of the date's ISO week. */
export function mondayOf(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7));
}

/** Week presets cover whole ISO weeks ending with the current one; months end today. */
export function presetRange(preset: Exclude<RangePreset, "custom">, today: Date): DateRange {
  if (preset === "3m") {
    const start = new Date(today);
    start.setMonth(start.getMonth() - 3);
    return { from: isoDate(addDays(start, 1)), to: isoDate(today) };
  }
  const weeks = preset === "4w" ? 4 : 8;
  return { from: isoDate(addDays(mondayOf(today), -7 * (weeks - 1))), to: isoDate(today) };
}

/** Problem with a custom range, or null when it is valid. */
export function rangeError({ from, to }: DateRange): string | null {
  if (!from || !to) {
    return "Choose both a start and an end date.";
  }
  if (to < from) {
    return "The end date must be on or after the start date.";
  }
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  if (days > MAX_RANGE_DAYS) {
    return "The range can span at most two years.";
  }
  return null;
}

// -------------------------------------------------------------------------- formatting
/** 330 → "5:30 min/km"; null → "–" (never a fake pace). */
export function formatPaceMinKm(secondsPerKm: number | null): string {
  if (secondsPerKm === null) {
    return "–";
  }
  const total = Math.round(secondsPerKm);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} min/km`;
}

/** Axis tick: 330 → "5:30". */
export function paceTick(secondsPerKm: number): string {
  const total = Math.round(secondsPerKm);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** 12345 → "12.3 km" (one decimal for summaries and charts). */
export function km(meters: number): string {
  return `${(meters / 1000).toFixed(1)} km`;
}

export function kmValue(meters: number): number {
  return Math.round(meters / 100) / 10;
}

export function formatPct(value: number | null): string {
  return value === null ? "–" : `${value.toFixed(value % 1 === 0 ? 0 : 1)} %`;
}

/** "+12 %" / "−5 %" versus a previous period; null when there is nothing to compare. */
export function formatChange(value: number | null): string | null {
  if (value === null) {
    return null;
  }
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : rounded < 0 ? "−" : "±"}${Math.abs(rounded)} %`;
}

/** "2026-11-02" → "2 Nov" (dates are calendar dates: formatted in UTC to avoid shifts). */
export function shortDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function dateTime(iso: string | null): string {
  if (!iso) {
    return "never";
  }
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const SYNC_LABELS: Record<SyncState, string> = {
  synchronized: "Up to date",
  catching_up: "Updating",
  incomplete: "Incomplete",
  stalled: "Paused",
  unknown: "Starting",
};
