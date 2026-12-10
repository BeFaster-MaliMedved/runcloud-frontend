/**
 * Progress Service GraphQL client (graphql-request: small, no normalized cache needed).
 * The bearer token comes from the existing MSAL integration (getAccessToken); every request is
 * cancellable through an AbortSignal. Results are cached in memory for a short time per range so
 * switching filters back and forth does not refetch; `fresh: true` bypasses the cache.
 */
import { ClientError, request } from "graphql-request";

import { config } from "../config";
import type { DateRange, ProgressDashboard } from "../domain/progress";
import { ApiError, ApiTimeoutError, type TokenProvider } from "./client";

const ENDPOINT = "/api/progress/graphql";
const CACHE_MS = 30_000;
const TIMEOUT_MS = 15_000;

/** One round trip for the whole page; every field is bounded by the range on the server. */
export const DASHBOARD_QUERY = /* GraphQL */ `
  query ProgressDashboard($from: Date!, $to: Date!) {
    progressOverview {
      today
      timeZone
      hasData
      thisWeek { ...Week }
      previousWeek { ...Week }
      distanceChangePct
      adherenceLast4Weeks { ...AdherenceFields }
      sync { state message lastProcessedAt lastRebuiltAt pendingEvents waitingPlanEvents failedEvents }
    }
    weeklyProgress(from: $from, to: $to) { ...Week }
    paceTrend(from: $from, to: $to, period: WEEK) {
      periodStart averagePaceSPerKm distanceM runCount paceElapsedRuns
    }
    trainingAdherence(from: $from, to: $to) { ...AdherenceFields }
    plannedVsActual(from: $from, to: $to) {
      weekStart plannedDistanceM actualDistanceM plannedWorkouts eligibleWorkouts
      completedWorkouts completedAsPlanned completedDifferentDistance missedWorkouts
      unplannedRuns completionPct
    }
    runningFrequency(from: $from, to: $to) {
      weeks runs activeDays averageRunsPerWeek weeksWithRuns currentStreakWeeks
    }
    activities(from: $from, to: $to, limit: 10) {
      total
      items {
        activityId localDate activityType distanceM movingDurationS elapsedDurationS
        paceSPerKm paceBasis averageHeartRate matchedWorkoutType
      }
    }
  }
  fragment Week on WeeklyProgress {
    weekStart runCount activeDays distanceM movingDurationS elapsedDurationS
    averagePaceSPerKm paceElapsedRuns plannedWorkouts plannedDistanceM completedWorkouts
  }
  fragment AdherenceFields on AdherenceSummary {
    eligibleWorkouts completedWorkouts missedWorkouts manuallyCompleted completedWithActivity
    adherencePct plannedDistanceM completedDistanceM upcomingWorkouts definition
  }
`;

type DashboardVariables = { from: string; to: string };

const cache = new Map<string, { at: number; data: ProgressDashboard }>();

export function clearProgressCache(): void {
  cache.clear();
}

export interface ProgressApi {
  dashboard(
    range: DateRange,
    options?: { signal?: AbortSignal; fresh?: boolean },
  ): Promise<ProgressDashboard>;
}

export function progressApi(getToken: TokenProvider): ProgressApi {
  return {
    async dashboard(range, { signal, fresh = false } = {}) {
      const key = `${range.from}|${range.to}`;
      const hit = cache.get(key);
      if (!fresh && hit && Date.now() - hit.at < CACHE_MS) {
        return hit.data;
      }
      const data = await send<ProgressDashboard>(
        DASHBOARD_QUERY,
        { from: range.from, to: range.to },
        getToken,
        signal,
      );
      cache.set(key, { at: Date.now(), data });
      return data;
    },
  };
}

async function send<T>(
  document: string,
  variables: DashboardVariables,
  getToken: TokenProvider,
  signal?: AbortSignal,
): Promise<T> {
  const token = await getToken();
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, TIMEOUT_MS);
  const abort = () => {
    controller.abort();
  };
  signal?.addEventListener("abort", abort);
  try {
    return await request<T, DashboardVariables>({
      url: `${config.apiBaseUrl}${ENDPOINT}`,
      document,
      variables,
      requestHeaders: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
  } catch (error) {
    if (signal?.aborted) {
      throw error; // cancelled by the caller: not an error to show
    }
    if (controller.signal.aborted) {
      throw new ApiTimeoutError(TIMEOUT_MS);
    }
    throw toApiError(error);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

/** HTTP failures (401 before GraphQL runs) and GraphQL errors as the app's ApiError. */
function toApiError(error: unknown): unknown {
  if (!(error instanceof ClientError)) {
    return error;
  }
  const { status, errors } = error.response;
  if (status && status >= 400) {
    return new ApiError(status, `Request failed (HTTP ${status}).`, null, null);
  }
  const first = errors?.[0];
  const code = (first?.extensions as { code?: string } | undefined)?.code ?? null;
  const message =
    code === "BAD_USER_INPUT" && first ? first.message : "The analytics could not be loaded.";
  return new ApiError(code === "BAD_USER_INPUT" ? 400 : 500, message, code, null);
}
