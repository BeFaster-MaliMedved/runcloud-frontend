import { useCallback, useEffect, useMemo, useState } from "react";

import { progressApi, type ProgressApi } from "../api/progress";
import { useAuth } from "../auth/AuthContext";
import type { DateRange, ProgressDashboard } from "../domain/progress";

export function useProgressApi(): ProgressApi {
  const { getAccessToken } = useAuth();
  return useMemo(() => progressApi(getAccessToken), [getAccessToken]);
}

/** While analytics are catching up, refetch this often (bounded number of times). */
export const CATCH_UP_REFRESH_MS = 10_000;
const MAX_CATCH_UP_REFRESHES = 12;

export interface DashboardState {
  data: ProgressDashboard | null;
  error: unknown;
  loading: boolean;
  refresh: () => void;
}

/**
 * Loads the dashboard for `range`. A newer range (or unmount) cancels the request in flight.
 * Refetches when the tab becomes visible again (new runs may have been imported meanwhile) and,
 * a bounded number of times, while the server reports that it is still catching up.
 */
export function useProgressDashboard(range: DateRange | null): DashboardState {
  const api = useProgressApi();
  const key = range ? `${range.from}|${range.to}` : null;
  const [result, setResult] = useState<{ key: string | null; data: ProgressDashboard | null; error: unknown }>(
    { key: null, data: null, error: null },
  );
  const [refreshing, setRefreshing] = useState(false);
  const [round, setRound] = useState({ n: 0, fresh: false });
  const [catchUps, setCatchUps] = useState(0);

  useEffect(() => {
    if (range === null) {
      return;
    }
    const requested = `${range.from}|${range.to}`;
    const controller = new AbortController();
    api.dashboard(range, { signal: controller.signal, fresh: round.fresh }).then(
      (value) => {
        setResult({ key: requested, data: value, error: null });
        setRefreshing(false);
      },
      (caught: unknown) => {
        if (!controller.signal.aborted) {
          setResult((previous) => ({ key: requested, data: previous.data, error: caught }));
          setRefreshing(false);
        }
      },
    );
    return () => {
      controller.abort();
    };
  }, [api, range, round]);

  const refresh = useCallback(() => {
    setRefreshing(true);
    setRound((value) => ({ n: value.n + 1, fresh: true }));
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        setRound((value) => ({ n: value.n + 1, fresh: true }));
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const data = result.data;
  const catchingUp = data?.progressOverview.sync.state === "catching_up";
  useEffect(() => {
    if (!catchingUp || catchUps >= MAX_CATCH_UP_REFRESHES) {
      return;
    }
    const timer = setTimeout(() => {
      setCatchUps((value) => value + 1);
      setRound((value) => ({ n: value.n + 1, fresh: true }));
    }, CATCH_UP_REFRESH_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [catchingUp, catchUps, data]);

  return {
    data,
    error: result.key === key ? result.error : null,
    loading: refreshing || result.key !== key,
    refresh,
  };
}
