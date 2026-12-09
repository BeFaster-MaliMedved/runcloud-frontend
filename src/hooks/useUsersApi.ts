import { useMemo } from "react";

import { usersApi, type UsersApi } from "../api/users";
import { useAuth } from "../auth/AuthContext";

export function useUsersApi(): UsersApi {
  const { getAccessToken } = useAuth();
  return useMemo(() => usersApi(getAccessToken), [getAccessToken]);
}
