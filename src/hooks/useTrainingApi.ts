import { useMemo } from "react";

import { trainingApi, type TrainingApi } from "../api/training";
import { useAuth } from "../auth/AuthContext";

export function useTrainingApi(): TrainingApi {
  const { getAccessToken } = useAuth();
  return useMemo(() => trainingApi(getAccessToken), [getAccessToken]);
}
