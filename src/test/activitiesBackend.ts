import { vi } from "vitest";

import type { Activity, Connection, SyncJob } from "../domain/activities";
import { jsonResponse } from "./fetch";

const BASE = "http://localhost:8000/api/activities/v1";
const MANUAL_FIELDS = [
  "local_date",
  "start_time",
  "utc_offset_minutes",
  "distance_m",
  "duration_s",
  "name",
  "average_heart_rate",
];

export function makeActivity(overrides: Partial<Activity> = {}): Activity {
  return {
    id: "a-1",
    source: "garmin",
    external_id: "1001",
    name: "Morning Run",
    activity_type: "running",
    start_time: "2026-12-05T06:30:00Z",
    local_start_time: "2026-12-05T07:30:00",
    local_date: "2026-12-05",
    utc_offset_minutes: 60,
    distance_m: 10000,
    moving_duration_s: 3000,
    elapsed_duration_s: 3100,
    average_pace_s_per_km: 300,
    average_heart_rate: 150,
    max_heart_rate: 172,
    elevation_gain_m: 55,
    calories: 640,
    editable: false,
    created_at: "2026-12-05T08:00:00Z",
    updated_at: "2026-12-05T08:00:00Z",
    ...overrides,
  };
}

function makeJob(overrides: Partial<SyncJob> = {}): SyncJob {
  return {
    id: "job-1",
    provider: "demo",
    sync_type: "initial",
    status: "queued",
    range_start: "2026-11-09",
    range_end: "2026-12-10",
    fetched_count: 0,
    imported_count: 0,
    updated_count: 0,
    skipped_count: 0,
    deleted_count: 0,
    error_summary: null,
    retry_count: 0,
    next_attempt_at: null,
    started_at: null,
    finished_at: null,
    created_at: "2026-12-09T10:00:00Z",
    ...overrides,
  };
}

const NOT_CONNECTED: Connection = {
  status: "not_connected",
  provider: null,
  demo: false,
  scenario: null,
  connected_at: null,
  last_successful_sync_at: null,
  last_sync_attempt_at: null,
  last_error: null,
  active_job_id: null,
};

function error(status: number, code: string, message: string, details?: unknown) {
  return jsonResponse(status, { error: { code, message, ...(details ? { details } : {}) } });
}

/** In-memory fake of the Activity Service endpoints behind Kong, for page tests. */
export function fakeActivitiesBackend(initial: { activities?: Activity[]; connection?: Partial<Connection> } = {}) {
  const state = {
    activities: initial.activities ?? [],
    connection: { ...NOT_CONNECTED, ...initial.connection },
    jobs: [] as SyncJob[],
    requests: [] as { method: string; path: string; query: string; body: unknown }[],
    /** The next job poll returns this status (then the job stays there). */
    jobOutcome: { status: "completed", imported_count: 12 } as Partial<SyncJob>,
    validKey: "valid-garmin-key",
  };

  const handle = (method: string, url: URL, body: unknown): Response => {
    const path = url.pathname.replace("/api/activities/v1", "");
    state.requests.push({ method, path, query: url.search, body });

    if (path === "/activities" && method === "GET") {
      const page = Number(url.searchParams.get("page"));
      const size = Number(url.searchParams.get("page_size"));
      const source = url.searchParams.get("source");
      const sortBy = url.searchParams.get("sort_by");
      let items = state.activities.filter((a) => !source || a.source === source);
      if (sortBy === "distance") {
        items = [...items].sort((a, b) => b.distance_m - a.distance_m);
      }
      return jsonResponse(200, {
        items: items.slice((page - 1) * size, page * size),
        total: items.length,
        page,
        page_size: size,
      });
    }
    if (path === "/activities/manual" && method === "POST") {
      const input = body as Record<string, unknown>;
      const extra = Object.keys(input).filter((key) => !MANUAL_FIELDS.includes(key));
      if (extra.length > 0) {
        return error(422, "validation_error", "Request validation failed.", [{ msg: "Extra inputs are not permitted" }]);
      }
      const distance = input.distance_m as number;
      const duration = input.duration_s as number;
      const created = makeActivity({
        id: `m-${String(state.activities.length + 1)}`,
        source: "manual",
        external_id: null,
        name: (input.name as string | null) ?? null,
        local_date: input.local_date as string,
        local_start_time: `${input.local_date as string}T${input.start_time as string}:00`,
        distance_m: distance,
        elapsed_duration_s: duration,
        moving_duration_s: null,
        average_pace_s_per_km: duration / (distance / 1000),
        average_heart_rate: (input.average_heart_rate as number | null) ?? null,
        editable: true,
      });
      state.activities.push(created);
      return jsonResponse(201, created);
    }
    const activityMatch = /^\/activities\/([^/]+)$/.exec(path);
    if (activityMatch) {
      const activity = state.activities.find((a) => a.id === activityMatch[1]);
      if (!activity) {
        return error(404, "not_found", "Activity not found.");
      }
      if (method === "GET") {
        return jsonResponse(200, activity);
      }
      if (!activity.editable) {
        return error(409, "activity_read_only", "Imported activities are read-only.");
      }
      if (method === "DELETE") {
        state.activities = state.activities.filter((a) => a !== activity);
        return new Response(null, { status: 204 });
      }
      if (method === "PATCH") {
        const input = body as { distance_m: number; duration_s: number; name: string | null };
        Object.assign(activity, {
          distance_m: input.distance_m,
          elapsed_duration_s: input.duration_s,
          name: input.name,
          average_pace_s_per_km: input.duration_s / (input.distance_m / 1000),
        });
        return jsonResponse(200, activity);
      }
    }
    if (path === "/connection" && method === "GET") {
      return jsonResponse(200, state.connection);
    }
    if (path === "/connection" && method === "POST") {
      const request = body as { provider: string; api_key?: string; scenario?: string };
      if (request.provider === "garmin_personal" && request.api_key !== state.validKey) {
        return error(422, "garmin_invalid_credentials", "Garmin rejected the Personal API key.");
      }
      const job = makeJob({ id: `job-${String(state.jobs.length + 1)}`, provider: request.provider });
      state.jobs.unshift(job);
      state.connection = {
        ...NOT_CONNECTED,
        status: "connected",
        provider: request.provider as Connection["provider"],
        demo: request.provider === "demo",
        scenario: request.scenario ?? null,
        connected_at: "2026-12-09T10:00:00Z",
        active_job_id: job.id,
      };
      return jsonResponse(200, state.connection);
    }
    if (path === "/connection" && method === "DELETE") {
      state.connection = { ...NOT_CONNECTED };
      return new Response(null, { status: 204 });
    }
    if (path === "/sync" && method === "POST") {
      const job = makeJob({ id: `job-${String(state.jobs.length + 1)}`, sync_type: "manual" });
      state.jobs.unshift(job);
      state.connection.active_job_id = job.id;
      return jsonResponse(202, { job, created: true });
    }
    if (path === "/sync/history" && method === "GET") {
      return jsonResponse(200, state.jobs);
    }
    const jobMatch = /^\/sync\/([^/]+)$/.exec(path);
    if (jobMatch && method === "GET") {
      const job = state.jobs.find((j) => j.id === jobMatch[1]);
      if (!job) {
        return error(404, "not_found", "Synchronization job not found.");
      }
      Object.assign(job, state.jobOutcome, { finished_at: "2026-12-09T10:01:00Z" });
      if (job.status === "completed") {
        state.connection.active_job_id = null;
        state.connection.last_successful_sync_at = "2026-12-09T10:01:00Z";
      }
      return jsonResponse(200, job);
    }
    return error(404, "not_found", "Not found");
  };

  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const body: unknown = init?.body ? JSON.parse(init.body as string) : undefined;
    if (url.pathname === "/api/coach/v1/feedback") {
      return Promise.resolve(jsonResponse(200, { items: [], total: 0, page: 1, page_size: 20 }));
    }
    if (!url.toString().startsWith(BASE)) {
      return Promise.resolve(jsonResponse(200, { status: "ok", service: "x", checks: {} }));
    }
    return Promise.resolve(handle(init?.method ?? "GET", url, body));
  });
  vi.stubGlobal("fetch", fetchMock);
  return { state, fetchMock };
}
