import { useMemo } from "react";

import { coachApi, type CoachApi } from "../api/coach";
import { useAuth } from "../auth/AuthContext";

export function useCoachApi(): CoachApi {
  const { getAccessToken } = useAuth();
  return useMemo(() => coachApi(getAccessToken), [getAccessToken]);
}
