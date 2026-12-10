import { vi } from "vitest";

import { localToday } from "../components/training/helpers";
import type {
  Draft,
  GenerationJob,
  Issue,
  Match,
  Plan,
  PlanVersion,
  PlanWorkout,
  RaceGoal,
  ScheduleDiff,
  Workout,
  WorkoutType,
} from "../domain/training";
import { addDays, mondayOf } from "../domain/training";
import { jsonResponse } from "./fetch";

const ROOT = "http://localhost:8000/api/training/v1";
export const TODAY = localToday();

/** items[index], or a test failure if it is not there. */
function at<T>(items: T[], index: number): T {
  const item = items[index];
  if (item === undefined) {
    throw new Error(`fake backend: no item at index ${String(index)}`);
  }
  return item;
}

function error(status: number, code: string, message: string, details?: unknown) {
  return jsonResponse(status, { error: { code, message, ...(details === undefined ? {} : { details }) } });
}

export function makeRace(overrides: Partial<RaceGoal> = {}): RaceGoal {
  return {
    id: "race-1",
    name: "City 10K",
    distance: "10k",
    distance_m: 10000,
    race_date: addDays(TODAY, 60),
    target_time_s: 2970,
    target_pace_s_per_km: 297,
    experience_override: null,
    status: "active",
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-01T10:00:00Z",
    ...overrides,
  };
}

/** Two weeks of workouts from this week's Monday: earlier ones are in the past. */
export function makeWorkouts(): Workout[] {
  const monday = mondayOf(TODAY);
  const types: [number, WorkoutType, string, number | null][] = [
    [1, "easy", "Easy run", 6000],
    [3, "intervals", "6 × 800 m", 8000],
    [6, "long", "Long run", 14000],
    [8, "easy", "Easy run", 7000],
    [10, "tempo", "Tempo run", 9000],
    [13, "long", "Long run", 15000],
  ];
  return types.map(([offset, type, title, distance]) => ({
    id: `w-${String(offset)}`,
    date: addDays(monday, offset),
    type,
    title,
    description: `${title} description`,
    distance_m: distance,
    duration_s: null,
    pace: { min_s_per_km: 330, max_s_per_km: 360 },
    intensity: type === "intervals" || type === "tempo" ? "hard" : "easy",
    segments: [],
    status: "planned",
    completion: null,
  }));
}

export function makeDraft(id: string, overrides: Partial<Draft> = {}): Draft {
  const workouts = makeWorkouts();
  const monday = mondayOf(TODAY);
  return {
    id,
    status: "pending",
    stale_reason: null,
    job_id: "job-1",
    race: { race_goal_id: "race-1", name: "City 10K", distance_m: 10000, race_date: addDays(TODAY, 60), target_time_s: 2970 },
    start_date: monday,
    end_date: addDays(monday, 13),
    time_zone: "Europe/Ljubljana",
    summary: "Two weeks building towards your 10K.",
    weeks: [1, 2].map((number) => ({
      number,
      start_date: addDays(monday, (number - 1) * 7),
      end_date: addDays(monday, number * 7 - 1),
      focus: number === 1 ? "Base" : "Build",
      planned_distance_m: number === 1 ? 28000 : 31000,
      completed_distance_m: 0,
      run_count: 3,
      completed_count: 0,
    })),
    workouts,
    warnings: [{ code: "short_preparation", severity: "warning", message: "Preparation time is short.", date: null, workout_ids: [] }],
    provider: "mock",
    model: "runcloud-mock-planner-v1",
    plan_id: null,
    total_distance_m: 59000,
    created_at: `${TODAY}T09:00:00Z`,
    expires_at: `${addDays(TODAY, 3)}T09:00:00Z`,
    ...overrides,
  };
}

function job(overrides: Partial<GenerationJob> = {}): GenerationJob {
  return {
    id: "job-1",
    status: "queued",
    race_goal_id: "race-1",
    attempts: 0,
    max_attempts: 3,
    next_attempt_at: null,
    provider: "mock",
    model: "runcloud-mock-planner-v1",
    warnings: [],
    error: null,
    draft_id: null,
    created_at: `${TODAY}T09:00:00Z`,
    updated_at: `${TODAY}T09:00:00Z`,
    finished_at: null,
    ...overrides,
  };
}

interface Options {
  race?: RaceGoal | null;
  withPlan?: boolean;
  drafts?: Draft[];
  matches?: Match[];
}

/** In-memory fake of the Training Plan Service (and the user preferences it shows). */
export function fakeTrainingBackend(options: Options = {}) {
  const state = {
    race: options.race === undefined ? makeRace() : options.race,
    plan: null as Plan | null,
    workouts: [] as Workout[],
    versions: [] as PlanVersion[],
    jobs: [] as GenerationJob[],
    drafts: options.drafts ?? [],
    matches: options.matches ?? [],
    /** What the first poll of a started job returns. */
    jobOutcome: { status: "completed" } as Partial<GenerationJob>,
    /** Warnings a dry run returns. */
    editWarnings: [] as Issue[],
    compareDiff: { added: [], removed: [], changed: [] } as ScheduleDiff,
    requests: [] as { method: string; path: string; query: string; body: unknown }[],
  };

  const addVersion = (event_type: string, description: string) => {
    if (!state.plan) return;
    state.plan = { ...state.plan, version: state.plan.version + 1 };
    state.versions.unshift({
      version: state.plan.version,
      event_type,
      occurred_at: `${TODAY}T10:00:00Z`,
      description,
      changed_workout_ids: [],
    });
  };

  const activate = (draft: Draft) => {
    state.workouts = draft.workouts.map((w) => ({ ...w }));
    state.plan = {
      id: "plan-1",
      status: "active",
      version: 0,
      race: draft.race,
      start_date: draft.start_date,
      end_date: draft.end_date,
      time_zone: draft.time_zone,
      summary: draft.summary,
      generated_by: { provider: draft.provider, model: draft.model },
      workout_count: draft.workouts.length,
      completed_count: 0,
      planned_distance_m: draft.total_distance_m,
      created_at: `${TODAY}T09:00:00Z`,
      updated_at: `${TODAY}T09:00:00Z`,
    };
    state.versions = [];
    addVersion("plan.created", "Plan created from a generated draft");
    addVersion("plan.activated", "Plan activated");
  };

  if (options.withPlan) {
    activate(makeDraft("draft-0", { status: "accepted" }));
  }

  const view = (workout: Workout): PlanWorkout => ({
    ...workout,
    plan_id: "plan-1",
    week_number: workout.date < addDays(mondayOf(TODAY), 7) ? 1 : 2,
    editable: workout.status === "planned" && workout.date > TODAY,
    missed: workout.status === "planned" && workout.date < TODAY,
    activity: null,
  });

  const handle = (method: string, url: URL, body: unknown): Response => {
    const path = url.pathname.replace("/api/training/v1", "");
    state.requests.push({ method, path, query: url.search, body });
    const input = (body ?? {}) as Record<string, unknown>;

    if (path === "/races/active") {
      return state.race ? jsonResponse(200, state.race) : error(404, "not_found", "No active race goal.");
    }
    if (path === "/races" && method === "POST") {
      state.race = makeRace({ ...(input as Partial<RaceGoal>), id: "race-2" });
      return jsonResponse(201, state.race);
    }
    if (path.startsWith("/races/") && method === "PATCH" && state.race) {
      state.race = { ...state.race, ...(input as Partial<RaceGoal>) };
      return jsonResponse(200, state.race);
    }
    if (path === "/plans/generate" && method === "POST") {
      const created = job({ id: `job-${String(state.jobs.length + 1)}` });
      state.jobs.unshift(created);
      return jsonResponse(202, created);
    }
    if (path === "/plans/jobs") {
      return jsonResponse(200, state.jobs);
    }
    const jobMatch = /^\/plans\/jobs\/([^/]+)$/.exec(path);
    if (jobMatch) {
      const index = state.jobs.findIndex((j) => j.id === jobMatch[1]);
      if (method === "DELETE") {
        state.jobs[index] = { ...at(state.jobs, index), status: "cancelled" };
      } else if (at(state.jobs, index).status === "queued") {
        const outcome = { ...state.jobOutcome };
        if (outcome.status === "completed") {
          const draft = makeDraft(`draft-${String(state.drafts.length + 1)}`);
          state.drafts.unshift(draft);
          outcome.draft_id = draft.id;
        }
        state.jobs[index] = { ...at(state.jobs, index), attempts: 1, ...outcome };
      }
      return jsonResponse(200, at(state.jobs, index));
    }
    if (path === "/plans/drafts") {
      return jsonResponse(200, state.drafts);
    }
    const draftMatch = /^\/plans\/drafts\/([^/]+)(\/accept)?$/.exec(path);
    if (draftMatch) {
      const draft = state.drafts.find((d) => d.id === draftMatch[1]);
      if (!draft) return error(404, "not_found", "Draft not found.");
      if (draftMatch[2] && method === "POST") {
        if (state.plan && !input.replace_active_plan) {
          return error(409, "active_plan_exists", "You already have an active plan.", { active_plan_id: state.plan.id });
        }
        draft.status = "accepted";
        activate(draft);
        return jsonResponse(201, { plan_id: "plan-1", version: 2, created: true });
      }
      if (method === "DELETE") {
        draft.status = "discarded";
        return new Response(null, { status: 204 });
      }
      return jsonResponse(200, draft);
    }
    if (path === "/plans/active" || path === "/plans/plan-1") {
      return state.plan ? jsonResponse(200, state.plan) : error(404, "not_found", "No active plan.");
    }
    if (path === "/plans/plan-1/calendar") {
      const from = url.searchParams.get("from") ?? "";
      const to = url.searchParams.get("to") ?? "";
      const workouts = state.workouts.filter((w) => w.date >= from && w.date <= to).map(view);
      const weeks = [...new Set(workouts.map((w) => w.week_number))].map((number) => {
        const inWeek = workouts.filter((w) => w.week_number === number);
        return {
          number,
          start_date: addDays(mondayOf(TODAY), (number - 1) * 7),
          end_date: addDays(mondayOf(TODAY), number * 7 - 1),
          focus: null,
          planned_distance_m: inWeek.reduce((sum, w) => sum + (w.distance_m ?? 0), 0),
          completed_distance_m: 0,
          run_count: inWeek.length,
          completed_count: inWeek.filter((w) => w.status === "completed").length,
        };
      });
      return jsonResponse(200, { plan_id: "plan-1", version: state.plan?.version, date_from: from, date_to: to, today: TODAY, weeks, workouts });
    }
    const workoutMatch = /^\/plans\/plan-1\/workouts\/([^/]+)(\/complete)?$/.exec(path);
    if (workoutMatch && state.plan) {
      const index = state.workouts.findIndex((w) => w.id === workoutMatch[1]);
      if (index < 0) return error(404, "not_found", "Workout not found.");
      if (method === "GET") return jsonResponse(200, view(at(state.workouts, index)));
      const expected = method === "DELETE" ? Number(url.searchParams.get("expected_version")) : input.expected_version;
      if (expected !== state.plan.version) {
        return error(409, "version_conflict", "The plan has changed.", { current_version: state.plan.version });
      }
      if (url.searchParams.get("dry_run") === "true") {
        return jsonResponse(200, { plan_id: "plan-1", version: state.plan.version, applied: false, warnings: state.editWarnings, workout: null });
      }
      if (workoutMatch[2]) {
        state.workouts[index] = {
          ...at(state.workouts, index),
          status: "completed",
          completion: { source: "manual", completed_at: `${TODAY}T10:00:00Z`, activity_id: null, note: null },
        };
        addVersion("workout.completed", "Workout completed");
      } else if (method === "DELETE") {
        state.workouts.splice(index, 1);
        addVersion("workout.removed", "Workout removed");
        return jsonResponse(200, { plan_id: "plan-1", version: state.plan.version, applied: true, warnings: [], workout: null });
      } else {
        const changes = { ...input };
        delete changes.expected_version;
        state.workouts[index] = { ...at(state.workouts, index), ...(changes as Partial<Workout>) };
        addVersion("workout.updated", "Workout changed");
      }
      return jsonResponse(200, { plan_id: "plan-1", version: state.plan.version, applied: true, warnings: state.editWarnings, workout: view(at(state.workouts, index)) });
    }
    if (path === "/plans/plan-1/versions") {
      return jsonResponse(200, state.versions);
    }
    if (path === "/plans/plan-1/compare") {
      return jsonResponse(200, { plan_id: "plan-1", from_version: Number(url.searchParams.get("from")), to_version: Number(url.searchParams.get("to")), diff: state.compareDiff });
    }
    if (path === "/plans/plan-1/restore" && state.plan) {
      if (input.expected_version !== state.plan.version) {
        return error(409, "version_conflict", "The plan has changed.");
      }
      addVersion("plan.restored", `Restored the schedule of version ${String(input.version)}`);
      return jsonResponse(200, { plan_id: "plan-1", version: state.plan.version, applied: true, warnings: [], workout: null });
    }
    if (path === "/matches") {
      const status = url.searchParams.get("status");
      return jsonResponse(200, state.matches.filter((m) => !status || m.status === status));
    }
    const matchAction = /^\/matches\/([^/]+)\/(confirm|reject)$/.exec(path);
    if (matchAction) {
      const match = state.matches.find((m) => m.activity_id === matchAction[1]);
      if (!match) return error(404, "not_found", "Not found.");
      if (matchAction[2] === "confirm") {
        match.status = "matched";
        const index = state.workouts.findIndex((w) => w.id === input.workout_id);
        state.workouts[index] = { ...at(state.workouts, index), status: "completed", completion: { source: "activity", completed_at: `${TODAY}T10:00:00Z`, activity_id: match.activity_id, note: null } };
        return jsonResponse(200, [match]);
      }
      match.status = "dismissed";
      return new Response(null, { status: 204 });
    }
    return error(404, "not_found", `Unhandled ${method} ${path}`);
  };

  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const method = init?.method ?? "GET";
    if (url.pathname === "/api/users/v1/me/preferences") {
      return Promise.resolve(
        jsonResponse(200, { experience_level: "intermediate", training_days: [2, 4, 7], long_run_day: 7, weekly_run_count: 3, distance_unit: "km" }),
      );
    }
    if (!url.toString().startsWith(ROOT)) {
      return Promise.resolve(jsonResponse(200, { status: "ok", service: "x", checks: {} }));
    }
    const body: unknown = init?.body ? JSON.parse(init.body as string) : undefined;
    return Promise.resolve(handle(method, url, body));
  });
  vi.stubGlobal("fetch", fetchMock);
  return { state, fetchMock };
}

export function makeMatch(overrides: Partial<Match> = {}): Match {
  return {
    activity_id: "act-9",
    status: "suggested",
    reason: "adjacent_day",
    decided_by: "auto",
    plan_id: "plan-1",
    workout_id: null,
    candidate_workout_ids: ["w-1"],
    activity: { activity_id: "act-9", local_date: addDays(mondayOf(TODAY), 2), distance_m: 6100, duration_s: 2000, average_pace_s_per_km: 328, source: "garmin" },
    updated_at: `${TODAY}T08:00:00Z`,
    ...overrides,
  };
}
