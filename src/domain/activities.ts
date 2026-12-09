/** Activity Service types (mirror the API schemas) and display helpers. */

export type ActivitySource = "garmin" | "manual" | "demo";

export interface Activity {
  id: string;
  source: ActivitySource;
  external_id: string | null;
  name: string | null;
  activity_type: string;
  start_time: string;
  local_start_time: string;
  local_date: string;
  utc_offset_minutes: number;
  distance_m: number;
  moving_duration_s: number | null;
  elapsed_duration_s: number;
  average_pace_s_per_km: number | null;
  average_heart_rate: number | null;
  max_heart_rate: number | null;
  elevation_gain_m: number | null;
  calories: number | null;
  editable: boolean;
  created_at: string;
  updated_at: string;
}

export interface ActivityPage {
  items: Activity[];
  total: number;
  page: number;
  page_size: number;
}

export type SortField = "date" | "distance" | "duration" | "pace";
export type SortOrder = "asc" | "desc";

export interface ManualActivityInput {
  local_date: string;
  start_time: string;
  utc_offset_minutes: number;
  distance_m: number;
  duration_s: number;
  name: string | null;
  average_heart_rate: number | null;
}

export type ConnectionStatus =
  "not_connected" | "connected" | "error" | "reauthorization_required";
export type Provider = "garmin_personal" | "demo";

export interface Connection {
  status: ConnectionStatus;
  provider: Provider | null;
  demo: boolean;
  scenario: string | null;
  connected_at: string | null;
  last_successful_sync_at: string | null;
  last_sync_attempt_at: string | null;
  last_error: string | null;
  active_job_id: string | null;
}

export type JobStatus =
  "queued" | "running" | "completed" | "failed" | "retry_pending";

export interface SyncJob {
  id: string;
  provider: string;
  sync_type: "initial" | "manual" | "scheduled";
  status: JobStatus;
  range_start: string;
  range_end: string;
  fetched_count: number;
  imported_count: number;
  updated_count: number;
  skipped_count: number;
  deleted_count: number;
  error_summary: string | null;
  retry_count: number;
  next_attempt_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export const ACTIVE_JOB_STATUSES: readonly JobStatus[] = [
  "queued",
  "running",
  "retry_pending",
];

export const DEMO_SCENARIOS = [
  {
    value: "normal",
    label: "Normal – about 4 runs a week, with realistic gaps and edge cases",
  },
  { value: "empty", label: "Empty – a connected account without activities" },
  {
    value: "expired_credentials",
    label: "Expired credentials – sync fails, reconnect required",
  },
  {
    value: "rate_limited",
    label: "Rate limited – sync is retried, then fails",
  },
  { value: "unavailable", label: "Garmin unavailable – timeouts, retried" },
] as const;

export const SOURCE_LABELS: Record<ActivitySource, string> = {
  garmin: "Garmin",
  manual: "Manual",
  demo: "Demo",
};

/** 10234.5 m → "10.23 km" */
export function formatDistance(meters: number): string {
  return `${(meters / 1000).toFixed(2)} km`;
}

/** 3725 s → "1:02:05", 1500 s → "25:00" */
export function formatDuration(seconds: number | null): string {
  if (seconds === null) {
    return "–";
  }
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`;
}

/** 305 s/km → "5:05 /km" */
export function formatPace(secondsPerKm: number | null): string {
  if (secondsPerKm === null) {
    return "–";
  }
  const total = Math.round(secondsPerKm);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")} /km`;
}

/** Parses "h:mm:ss", "mm:ss" or plain minutes ("45") into seconds; null if invalid. */
export function parseDuration(text: string): number | null {
  const value = text.trim();
  if (!/^\d+(:\d{1,2}){0,2}$/.test(value)) {
    return null;
  }
  const parts = value.split(":").map(Number);
  if (parts.slice(1).some((part) => part >= 60)) {
    return null;
  }
  // "45" means minutes; "mm:ss" and "h:mm:ss" are positional.
  const seconds =
    parts.length === 1
      ? parts.reduce((sum, part) => sum + part * 60, 0)
      : parts.reduce((sum, part) => sum * 60 + part, 0);
  return seconds > 0 ? seconds : null;
}

export function paceFor(
  distanceMeters: number,
  durationSeconds: number,
): number | null {
  return distanceMeters > 0 && durationSeconds > 0
    ? durationSeconds / (distanceMeters / 1000)
    : null;
}

/** The browser's UTC offset (minutes east of UTC) at a given local date and time. */
export function utcOffsetMinutesAt(
  localDate: string,
  localTime: string,
): number {
  const offset = new Date(`${localDate}T${localTime}:00`).getTimezoneOffset();
  return Number.isNaN(offset) ? 0 : -offset;
}

/** Client-side checks mirroring the API (the API validates again). */
export function validateManualActivity(
  input: {
    local_date: string;
    start_time?: string;
    distance_km: string;
    duration: string;
    average_heart_rate: string;
  },
  now: Date = new Date(),
): string | null {
  if (!input.local_date) {
    return "Choose the date of the run.";
  }
  const start = new Date(`${input.local_date}T${input.start_time || "00:00"}:00`);
  if (!Number.isNaN(start.getTime()) && start.getTime() > now.getTime() + 60 * 60 * 1000) {
    return "The run cannot start in the future.";
  }
  const distance = Number(input.distance_km);
  if (
    !input.distance_km ||
    !Number.isFinite(distance) ||
    distance <= 0 ||
    distance > 500
  ) {
    return "Distance must be between 0 and 500 km.";
  }
  const duration = parseDuration(input.duration);
  if (duration === null) {
    return "Enter the duration as h:mm:ss, mm:ss or minutes.";
  }
  const pace = paceFor(distance * 1000, duration);
  if (pace !== null && pace < 120) {
    return "That pace is faster than 2:00 /km. Check the distance and duration.";
  }
  if (input.average_heart_rate) {
    const hr = Number(input.average_heart_rate);
    if (!Number.isInteger(hr) || hr < 25 || hr > 250) {
      return "Average heart rate must be a whole number between 25 and 250.";
    }
  }
  return null;
}

export function formatDateTime(iso: string | null): string {
  if (!iso) {
    return "never";
  }
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** The manual-entry form's raw text fields. */
export interface ManualDraft {
  local_date: string;
  start_time: string;
  distance_km: string;
  duration: string;
  name: string;
  average_heart_rate: string;
}

export function toManualInput(draft: ManualDraft): ManualActivityInput {
  return {
    local_date: draft.local_date,
    start_time: draft.start_time,
    utc_offset_minutes: utcOffsetMinutesAt(draft.local_date, draft.start_time),
    distance_m: Math.round(Number(draft.distance_km) * 1000 * 10) / 10,
    duration_s: parseDuration(draft.duration) ?? 0,
    name: draft.name.trim() || null,
    average_heart_rate: draft.average_heart_rate
      ? Number(draft.average_heart_rate)
      : null,
  };
}

/** Current local date ("YYYY-MM-DD") and time ("HH:MM"): a valid default start for a new run. */
export function localNow(now: Date = new Date()): { date: string; time: string } {
  const pad = (value: number) => String(value).padStart(2, "0");
  return {
    date: `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
  };
}
