import { vi } from "vitest";

import { clearProgressCache } from "../api/progress";
import type { ProgressDashboard, WeekVolume } from "../domain/progress";
import { jsonResponse } from "./fetch";

export function week(weekStart: string, overrides: Partial<WeekVolume> = {}): WeekVolume {
  return {
    weekStart,
    runCount: 0,
    activeDays: 0,
    distanceM: 0,
    movingDurationS: 0,
    elapsedDurationS: 0,
    averagePaceSPerKm: null,
    paceElapsedRuns: 0,
    plannedWorkouts: 0,
    plannedDistanceM: 0,
    completedWorkouts: 0,
    ...overrides,
  };
}

const ADHERENCE = {
  eligibleWorkouts: 4,
  completedWorkouts: 3,
  missedWorkouts: 1,
  manuallyCompleted: 1,
  completedWithActivity: 2,
  adherencePct: 75,
  plannedDistanceM: 32_000,
  completedDistanceM: 21_000,
  upcomingWorkouts: 2,
  definition: "Completed scheduled run workouts / eligible scheduled run workouts x 100.",
};

/** Deterministic sample analytics (no real user data). */
export function sampleDashboard(): ProgressDashboard {
  const previous = week("2026-11-30", { runCount: 3, distanceM: 20_000, averagePaceSPerKm: 340 });
  const current = week("2026-12-07", {
    runCount: 2,
    activeDays: 2,
    distanceM: 15_000,
    movingDurationS: 4800,
    averagePaceSPerKm: 320,
  });
  return {
    progressOverview: {
      today: "2026-12-10",
      timeZone: "Europe/Ljubljana",
      hasData: true,
      thisWeek: current,
      previousWeek: previous,
      distanceChangePct: -25,
      adherenceLast4Weeks: ADHERENCE,
      sync: {
        state: "synchronized",
        message: "Up to date with all received runs and plan changes.",
        lastProcessedAt: "2026-12-10T08:30:00Z",
        lastRebuiltAt: null,
        pendingEvents: 0,
        waitingPlanEvents: 0,
        failedEvents: 0,
      },
    },
    weeklyProgress: [week("2026-11-23"), previous, current],
    paceTrend: [
      { periodStart: "2026-11-23", averagePaceSPerKm: null, distanceM: 0, runCount: 0, paceElapsedRuns: 0 },
      { periodStart: "2026-11-30", averagePaceSPerKm: 340, distanceM: 20_000, runCount: 3, paceElapsedRuns: 1 },
      { periodStart: "2026-12-07", averagePaceSPerKm: 320, distanceM: 15_000, runCount: 2, paceElapsedRuns: 0 },
    ],
    trainingAdherence: ADHERENCE,
    plannedVsActual: [
      {
        weekStart: "2026-11-30",
        plannedDistanceM: 24_000,
        actualDistanceM: 20_000,
        plannedWorkouts: 3,
        eligibleWorkouts: 3,
        completedWorkouts: 2,
        completedAsPlanned: 1,
        completedDifferentDistance: 1,
        missedWorkouts: 1,
        unplannedRuns: 1,
        completionPct: 66.7,
      },
    ],
    runningFrequency: {
      weeks: 3,
      runs: 5,
      activeDays: 5,
      averageRunsPerWeek: 1.67,
      weeksWithRuns: 2,
      currentStreakWeeks: 2,
    },
    activities: {
      total: 5,
      items: [
        {
          activityId: "a-1",
          localDate: "2026-12-09",
          activityType: "running",
          distanceM: 10_000,
          movingDurationS: 3000,
          elapsedDurationS: 3100,
          paceSPerKm: 300,
          paceBasis: "moving",
          averageHeartRate: 150,
          matchedWorkoutType: "tempo",
        },
        {
          activityId: "a-2",
          localDate: "2026-12-08",
          activityType: "running",
          distanceM: 5000,
          movingDurationS: null,
          elapsedDurationS: 1800,
          paceSPerKm: 360,
          paceBasis: "elapsed",
          averageHeartRate: null,
          matchedWorkoutType: null,
        },
      ],
    },
  };
}

export interface ProgressRequest {
  query: string;
  variables: { from: string; to: string };
  authorization: string | null;
  signal: AbortSignal | null;
}

/** Fake Progress GraphQL endpoint (global fetch). */
export function fakeProgressBackend(dashboard: ProgressDashboard = sampleDashboard()) {
  clearProgressCache();
  const state = {
    dashboard,
    requests: [] as ProgressRequest[],
    failWith: null as null | { status: number } | { graphql: string; code: string },
    hold: false,
    release: () => {},
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      if (!url.endsWith("/api/progress/graphql")) {
        return jsonResponse(404, { error: { code: "not_found", message: "Not found." } });
      }
      const body = JSON.parse(init?.body as string) as Omit<ProgressRequest, "authorization" | "signal">;
      const headers = new Headers(init?.headers);
      state.requests.push({ ...body, authorization: headers.get("Authorization"), signal: init?.signal ?? null });
      if (state.hold) {
        await new Promise<void>((resolve) => {
          state.release = resolve;
        });
      }
      const failure = state.failWith;
      if (failure && "status" in failure) {
        return jsonResponse(failure.status, { detail: "Authentication required" });
      }
      if (failure && "graphql" in failure) {
        return jsonResponse(200, { data: null, errors: [{ message: failure.graphql, extensions: { code: failure.code } }] });
      }
      return jsonResponse(200, { data: state.dashboard });
    }),
  );
  return state;
}
