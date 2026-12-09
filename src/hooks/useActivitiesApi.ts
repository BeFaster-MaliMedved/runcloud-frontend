import { useMemo } from "react";

import { activitiesApi, type ActivitiesApi } from "../api/activities";
import { useAuth } from "../auth/AuthContext";

export function useActivitiesApi(): ActivitiesApi {
  const { getAccessToken } = useAuth();
  return useMemo(() => activitiesApi(getAccessToken), [getAccessToken]);
}
