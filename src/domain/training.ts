/** Training Plan Service types (mirror the API schemas) and display helpers. */

import type { ExperienceLevel } from "./users";

export type RaceDistance = "5k" | "10k" | "half_marathon" | "marathon" | "custom";
export type RaceStatus = "active" | "completed" | "archived";
export type WorkoutType = "easy" | "long" | "tempo" | "intervals" | "recovery" | "rest" | "race";
export type Intensity = "rest" | "easy" | "moderate" | "hard" | "race";
export type SegmentType = "warmup" | "steady" | "interval" | "recovery" | "cooldown" | "race";
export type JobStatus =
  | "queued"
  | "running"
  | "validating"
  | "retry_pending"
  | "completed"
  | "failed"
  | "cancelled";

export interface RaceGoal {
  id: string;
  name: string | null;
  distance: RaceDistance;
  distance_m: number;
  race_date: string;
  target_time_s: number;
  target_pace_s_per_km: number;
  experience_override: ExperienceLevel | null;
  status: RaceStatus;
  created_at: string;
  updated_at: string;
}

export interface RaceInput {
  name: string | null;
  distance: RaceDistance;
  custom_distance_m: number | null;
  race_date: string;
  target_time_s: number;
  experience_override: ExperienceLevel | null;
}

export interface Issue {
  code: string;
  severity: "error" | "warning";
  message: string;
  date: string | null;
  workout_ids: string[];
}

export interface GenerationJob {
  id: string;
  status: JobStatus;
  race_goal_id: string;
  attempts: number;
  max_attempts: number;
  next_attempt_at: string | null;
  provider: string | null;
  model: string | null;
  warnings: Issue[];
  error: { code: string; message: string; details: unknown[] | null } | null;
  draft_id: string | null;
  created_at: string;
  updated_at: string;
  finished_at: string | null;
}

export interface PaceRange {
  min_s_per_km: number;
  max_s_per_km: number;
}

export interface Segment {
  order: number;
  type: SegmentType;
  distance_m: number | null;
  duration_s: number | null;
  repetitions: number;
  pace: PaceRange | null;
  recovery: string | null;
}

export interface Completion {
  source: "manual" | "activity";
  completed_at: string;
  activity_id: string | null;
  note: string | null;
}

export interface Workout {
  id: string;
  date: string;
  type: WorkoutType;
  title: string;
  description: string;
  distance_m: number | null;
  duration_s: number | null;
  pace: PaceRange | null;
  intensity: Intensity;
  segments: Segment[];
  status: "planned" | "completed";
  completion: Completion | null;
}

export interface MatchedActivity {
  activity_id: string;
  local_date: string;
  distance_m: number;
  duration_s: number | null;
  average_pace_s_per_km: number | null;
  source: string;
}

export interface PlanWorkout extends Workout {
  plan_id: string;
  week_number: number;
  editable: boolean;
  missed: boolean;
  activity: MatchedActivity | null;
}

export interface WeekSummary {
  number: number;
  start_date: string;
  end_date: string;
  focus: string | null;
  planned_distance_m: number;
  completed_distance_m: number;
  run_count: number;
  completed_count: number;
}

export interface RaceSnapshot {
  race_goal_id: string;
  name: string | null;
  distance_m: number;
  race_date: string;
  target_time_s: number;
}

export interface Draft {
  id: string;
  status: "pending" | "accepted" | "discarded";
  stale_reason: string | null;
  job_id: string;
  race: RaceSnapshot;
  start_date: string;
  end_date: string;
  time_zone: string;
  summary: string;
  weeks: WeekSummary[];
  workouts: Workout[];
  warnings: Issue[];
  provider: string;
  model: string;
  plan_id: string | null;
  total_distance_m: number;
  created_at: string;
  expires_at: string;
}

export interface Plan {
  id: string;
  status: "active" | "archived" | "completed";
  version: number;
  race: RaceSnapshot;
  start_date: string;
  end_date: string;
  time_zone: string;
  summary: string;
  generated_by: { provider?: string; model?: string };
  workout_count: number;
  completed_count: number;
  planned_distance_m: number;
  created_at: string;
  updated_at: string;
}

export interface Calendar {
  plan_id: string;
  version: number;
  date_from: string;
  date_to: string;
  today: string;
  weeks: WeekSummary[];
  workouts: PlanWorkout[];
}

export interface CommandResult {
  plan_id: string;
  version: number;
  applied: boolean;
  warnings: Issue[];
  workout: PlanWorkout | null;
}

export interface PlanVersion {
  version: number;
  event_type: string;
  occurred_at: string;
  description: string;
  changed_workout_ids: string[];
}

export interface WorkoutChange {
  workout_id: string;
  fields: string[];
  before: Workout;
  after: Workout;
}

export interface ScheduleDiff {
  added: Workout[];
  removed: Workout[];
  changed: WorkoutChange[];
}

export interface Match {
  activity_id: string;
  status: "matched" | "suggested" | "unmatched" | "dismissed";
  reason: string;
  decided_by: string;
  plan_id: string | null;
  workout_id: string | null;
  candidate_workout_ids: string[];
  activity: MatchedActivity | null;
  updated_at: string;
}

export interface WorkoutChanges {
  date?: string;
  type?: WorkoutType;
  title?: string;
  description?: string;
  distance_m?: number | null;
  pace?: PaceRange | null;
  intensity?: Intensity;
}

export const ACTIVE_JOB_STATUSES: readonly JobStatus[] = ["queued", "running", "validating", "retry_pending"];

export const RACE_DISTANCES: readonly { value: RaceDistance; label: string; metres: number | null }[] = [
  { value: "5k", label: "5 km", metres: 5000 },
  { value: "10k", label: "10 km", metres: 10000 },
  { value: "half_marathon", label: "Half marathon", metres: 21097.5 },
  { value: "marathon", label: "Marathon", metres: 42195 },
  { value: "custom", label: "Other distance", metres: null },
];

export const WORKOUT_TYPES: readonly { value: WorkoutType; label: string; style: string }[] = [
  { value: "easy", label: "Easy run", style: "border-mint-300 bg-mint-100 text-pine-900" },
  { value: "long", label: "Long run", style: "border-sky-300 bg-sky-50 text-sky-900" },
  { value: "tempo", label: "Tempo", style: "border-amber-300 bg-amber-50 text-amber-900" },
  { value: "intervals", label: "Intervals", style: "border-ember-400 bg-orange-50 text-orange-900" },
  { value: "recovery", label: "Recovery", style: "border-slate-300 bg-slate-50 text-slate-700" },
  { value: "rest", label: "Rest", style: "border-slate-200 bg-white text-slate-500" },
  { value: "race", label: "Race", style: "border-red-400 bg-red-50 text-red-900" },
];

export const INTENSITY_FOR: Record<WorkoutType, Intensity> = {
  easy: "easy",
  long: "moderate",
  tempo: "hard",
  intervals: "hard",
  recovery: "easy",
  rest: "rest",
  race: "race",
};

export function workoutTypeLabel(type: WorkoutType): string {
  return WORKOUT_TYPES.find((item) => item.value === type)?.label ?? type;
}

export function workoutTypeStyle(type: WorkoutType): string {
  return WORKOUT_TYPES.find((item) => item.value === type)?.style ?? "";
}

/** "1:45:00" / "45:00" / "45" (minutes) → seconds; null if invalid. */
export function parseTime(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length === 0 || parts.length > 3 || parts.some((part) => !/^\d+$/.test(part))) {
    return null;
  }
  const numbers = parts.map(Number);
  if (numbers.length === 1) {
    return numbers.reduce((total, n) => total + n * 60, 0);
  }
  if (numbers.slice(1).some((n) => n >= 60)) {
    return null;
  }
  return numbers.reduce((total, n) => total * 60 + n, 0);
}

/** "5:30" → 330 s/km; null if invalid. */
export function parsePace(text: string): number | null {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(text.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function formatPaceValue(secondsPerKm: number): string {
  const total = Math.round(secondsPerKm);
  return `${String(Math.floor(total / 60))}:${String(total % 60).padStart(2, "0")}`;
}

export function formatPaceRange(pace: PaceRange | null): string {
  if (!pace) {
    return "–";
  }
  return `${formatPaceValue(pace.min_s_per_km)}–${formatPaceValue(pace.max_s_per_km)} /km`;
}

export function formatKm(metres: number | null): string {
  return metres === null ? "–" : `${(metres / 1000).toFixed(1)} km`;
}

// ---------------------------------------------------------------------------- calendar dates
// Plan dates are calendar dates ("YYYY-MM-DD") in the plan's time zone: computed in UTC so that
// the browser's own time zone can never shift a day.

export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function mondayOf(iso: string): string {
  const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(iso, -((weekday + 6) % 7));
}

export function firstOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function addMonths(iso: string, months: number): string {
  const date = new Date(`${firstOfMonth(iso)}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

export function lastOfMonth(iso: string): string {
  return addDays(addMonths(iso, 1), -1);
}

export function formatDay(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function formatMonth(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export const EVENT_LABELS: Record<string, string> = {
  "plan.created": "Created",
  "plan.activated": "Activated",
  "plan.archived": "Archived",
  "plan.completed": "Completed",
  "plan.restored": "Restored",
  "plan.proposal_applied": "AI Coach change",
  "workout.added": "Workout added",
  "workout.updated": "Workout changed",
  "workout.rescheduled": "Workout moved",
  "workout.removed": "Workout removed",
  "workout.completed": "Workout completed",
  "workout.activity_matched": "Activity matched",
  "workout.activity_unmatched": "Activity unmatched",
};
