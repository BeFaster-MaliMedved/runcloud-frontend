import type {
  Calendar,
  CommandResult,
  Draft,
  GenerationJob,
  Match,
  Plan,
  PlanVersion,
  PlanWorkout,
  RaceGoal,
  RaceInput,
  ScheduleDiff,
  Workout,
  WorkoutChanges,
  WorkoutType,
} from "../domain/training";
import { apiRequest, type TokenProvider } from "./client";

const BASE = "/api/training/v1";
const id = encodeURIComponent;

/** Training Plan Service API, bound to a token provider (normally useAuth().getAccessToken). */
export function trainingApi(getToken: TokenProvider) {
  const plan = (planId: string) => `${BASE}/plans/${id(planId)}`;
  const workout = (planId: string, workoutId: string) => `${plan(planId)}/workouts/${id(workoutId)}`;
  const dryRun = (preview: boolean) => (preview ? "?dry_run=true" : "");

  return {
    activeRace: () => apiRequest<RaceGoal>(`${BASE}/races/active`, getToken),
    createRace: (input: RaceInput, replaceActive = false) =>
      apiRequest<RaceGoal>(`${BASE}/races`, getToken, {
        method: "POST",
        body: { ...input, replace_active: replaceActive },
      }),
    updateRace: (raceId: string, input: Partial<RaceInput>) =>
      apiRequest<RaceGoal>(`${BASE}/races/${id(raceId)}`, getToken, { method: "PATCH", body: input }),

    generate: (timeZone: string) =>
      apiRequest<GenerationJob>(`${BASE}/plans/generate`, getToken, {
        method: "POST",
        body: { time_zone: timeZone },
      }),
    jobs: () => apiRequest<GenerationJob[]>(`${BASE}/plans/jobs`, getToken),
    job: (jobId: string) => apiRequest<GenerationJob>(`${BASE}/plans/jobs/${id(jobId)}`, getToken),
    cancelJob: (jobId: string) =>
      apiRequest<GenerationJob>(`${BASE}/plans/jobs/${id(jobId)}`, getToken, { method: "DELETE" }),
    drafts: () => apiRequest<Draft[]>(`${BASE}/plans/drafts`, getToken),
    draft: (draftId: string) => apiRequest<Draft>(`${BASE}/plans/drafts/${id(draftId)}`, getToken),
    acceptDraft: (draftId: string, replaceActivePlan = false) =>
      apiRequest<{ plan_id: string; version: number; created: boolean }>(
        `${BASE}/plans/drafts/${id(draftId)}/accept`,
        getToken,
        { method: "POST", body: { replace_active_plan: replaceActivePlan } },
      ),
    discardDraft: (draftId: string) =>
      apiRequest<null>(`${BASE}/plans/drafts/${id(draftId)}`, getToken, { method: "DELETE" }),

    activePlan: () => apiRequest<Plan>(`${BASE}/plans/active`, getToken),
    plan: (planId: string) => apiRequest<Plan>(plan(planId), getToken),
    calendar: (planId: string, from: string, to: string) =>
      apiRequest<Calendar>(
        `${plan(planId)}/calendar?${new URLSearchParams({ from, to }).toString()}`,
        getToken,
      ),
    workout: (planId: string, workoutId: string) =>
      apiRequest<PlanWorkout>(workout(planId, workoutId), getToken),
    editWorkout: (
      planId: string,
      workoutId: string,
      expectedVersion: number,
      changes: WorkoutChanges,
      preview = false,
    ) =>
      apiRequest<CommandResult>(`${workout(planId, workoutId)}${dryRun(preview)}`, getToken, {
        method: "PATCH",
        body: { expected_version: expectedVersion, ...changes },
      }),
    addWorkout: (
      planId: string,
      expectedVersion: number,
      input: WorkoutChanges & { date: string; type: WorkoutType; title: string },
      preview = false,
    ) =>
      apiRequest<CommandResult>(`${plan(planId)}/workouts${dryRun(preview)}`, getToken, {
        method: "POST",
        body: { expected_version: expectedVersion, ...input },
      }),
    removeWorkout: (planId: string, workoutId: string, expectedVersion: number) =>
      apiRequest<CommandResult>(
        `${workout(planId, workoutId)}?expected_version=${String(expectedVersion)}`,
        getToken,
        { method: "DELETE" },
      ),
    completeWorkout: (planId: string, workoutId: string, expectedVersion: number, note: string | null) =>
      apiRequest<CommandResult>(`${workout(planId, workoutId)}/complete`, getToken, {
        method: "POST",
        body: { expected_version: expectedVersion, note },
      }),

    versions: (planId: string) => apiRequest<PlanVersion[]>(`${plan(planId)}/versions`, getToken),
    version: (planId: string, version: number) =>
      apiRequest<{ version: number; current_version: number; workouts: Workout[]; changes_from_previous: ScheduleDiff | null }>(
        `${plan(planId)}/versions/${String(version)}`,
        getToken,
      ),
    compare: (planId: string, from: number, to: number) =>
      apiRequest<{ from_version: number; to_version: number; diff: ScheduleDiff }>(
        `${plan(planId)}/compare?from=${String(from)}&to=${String(to)}`,
        getToken,
      ),
    restore: (planId: string, version: number, expectedVersion: number) =>
      apiRequest<CommandResult>(`${plan(planId)}/restore`, getToken, {
        method: "POST",
        body: { version, expected_version: expectedVersion },
      }),

    matches: (status?: Match["status"]) =>
      apiRequest<Match[]>(`${BASE}/matches${status ? `?status=${status}` : ""}`, getToken),
    confirmMatch: (activityId: string, workoutId: string) =>
      apiRequest<Match[]>(`${BASE}/matches/${id(activityId)}/confirm`, getToken, {
        method: "POST",
        body: { workout_id: workoutId },
      }),
    rejectMatch: (activityId: string) =>
      apiRequest<null>(`${BASE}/matches/${id(activityId)}/reject`, getToken, { method: "POST" }),
  };
}

export type TrainingApi = ReturnType<typeof trainingApi>;
