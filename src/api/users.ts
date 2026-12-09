import type {
  Preferences,
  Profile,
  Unavailability,
  UnavailabilityInput,
} from "../domain/users";
import { apiRequest, type TokenProvider } from "./client";

const BASE = "/api/users/v1/me";

/** User Service API, bound to a token provider (normally useAuth().getAccessToken). */
export function usersApi(getToken: TokenProvider) {
  return {
    getProfile: () => apiRequest<Profile>(BASE, getToken),
    updateProfile: (update: { display_name?: string; onboarding_completed?: boolean }) =>
      apiRequest<Profile>(BASE, getToken, { method: "PATCH", body: update }),
    getPreferences: () => apiRequest<Preferences>(`${BASE}/preferences`, getToken),
    // Send only the editable fields: the API rejects unknown ones (e.g. a returned updated_at).
    putPreferences: (prefs: Preferences) =>
      apiRequest<Preferences>(`${BASE}/preferences`, getToken, {
        method: "PUT",
        body: {
          experience_level: prefs.experience_level,
          training_days: prefs.training_days,
          long_run_day: prefs.long_run_day,
          weekly_run_count: prefs.weekly_run_count,
          distance_unit: prefs.distance_unit,
        },
      }),
    listUnavailability: () => apiRequest<Unavailability[]>(`${BASE}/unavailability`, getToken),
    addUnavailability: (input: UnavailabilityInput) =>
      apiRequest<Unavailability>(`${BASE}/unavailability`, getToken, {
        method: "POST",
        body: input,
      }),
    updateUnavailability: (id: string, input: UnavailabilityInput) =>
      apiRequest<Unavailability>(`${BASE}/unavailability/${encodeURIComponent(id)}`, getToken, {
        method: "PATCH",
        body: input,
      }),
    deleteUnavailability: (id: string) =>
      apiRequest<null>(`${BASE}/unavailability/${encodeURIComponent(id)}`, getToken, {
        method: "DELETE",
      }),
  };
}

export type UsersApi = ReturnType<typeof usersApi>;
