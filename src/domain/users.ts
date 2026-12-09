/** Weekdays use ISO 8601 numbers everywhere (UI, API, database): 1 = Monday ... 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const WEEKDAYS: readonly { value: Weekday; short: string; long: string }[] = [
  { value: 1, short: "Mon", long: "Monday" },
  { value: 2, short: "Tue", long: "Tuesday" },
  { value: 3, short: "Wed", long: "Wednesday" },
  { value: 4, short: "Thu", long: "Thursday" },
  { value: 5, short: "Fri", long: "Friday" },
  { value: 6, short: "Sat", long: "Saturday" },
  { value: 7, short: "Sun", long: "Sunday" },
];

export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type DistanceUnit = "km" | "mi";

export interface Profile {
  id: string;
  display_name: string | null;
  email: string | null;
  onboarding_completed: boolean;
  onboarding_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Preferences {
  experience_level: ExperienceLevel | null;
  training_days: Weekday[];
  long_run_day: Weekday | null;
  weekly_run_count: number | null;
  distance_unit: DistanceUnit;
  /** Returned by the API; never sent back. */
  updated_at?: string;
}

export interface Unavailability {
  id: string;
  start_date: string;
  end_date: string;
  reason: string | null;
}

export interface UnavailabilityInput {
  start_date: string;
  end_date: string;
  reason: string | null;
}

/** The same rules the User Service enforces; checked here for immediate feedback. */
export function validatePreferences(prefs: Preferences): string[] {
  const problems: string[] = [];
  const days = prefs.training_days;
  if (prefs.long_run_day !== null && !days.includes(prefs.long_run_day)) {
    problems.push("The long-run day must be one of your training days.");
  }
  if (prefs.weekly_run_count !== null && days.length > 0 && prefs.weekly_run_count > days.length) {
    problems.push("Runs per week cannot exceed the number of training days.");
  }
  return problems;
}

export function validateDateRange(start: string, end: string): string | null {
  if (!start || !end) {
    return "Choose both a start and an end date.";
  }
  if (end < start) {
    return "The end date must be on or after the start date.";
  }
  return null;
}
