import type {
  Activity,
  ActivityPage,
  ActivitySource,
  Connection,
  ManualActivityInput,
  SortField,
  SortOrder,
  SyncJob,
} from "../domain/activities";
import { apiRequest, type TokenProvider } from "./client";

const BASE = "/api/activities/v1";

export interface ListQuery {
  page: number;
  pageSize: number;
  sortBy: SortField;
  order: SortOrder;
  source?: ActivitySource | "";
}

export type ConnectRequest =
  | { provider: "garmin_personal"; api_key: string }
  | { provider: "demo"; scenario: string };

/** Activity Service API, bound to a token provider (normally useAuth().getAccessToken). */
export function activitiesApi(getToken: TokenProvider) {
  return {
    list: (query: ListQuery) => {
      const params = new URLSearchParams({
        page: String(query.page),
        page_size: String(query.pageSize),
        sort_by: query.sortBy,
        order: query.order,
      });
      if (query.source) {
        params.set("source", query.source);
      }
      return apiRequest<ActivityPage>(
        `${BASE}/activities?${params.toString()}`,
        getToken,
      );
    },
    get: (id: string) =>
      apiRequest<Activity>(
        `${BASE}/activities/${encodeURIComponent(id)}`,
        getToken,
      ),
    createManual: (input: ManualActivityInput) =>
      apiRequest<Activity>(`${BASE}/activities/manual`, getToken, {
        method: "POST",
        body: input,
      }),
    updateManual: (id: string, input: Partial<ManualActivityInput>) =>
      apiRequest<Activity>(
        `${BASE}/activities/${encodeURIComponent(id)}`,
        getToken,
        {
          method: "PATCH",
          body: input,
        },
      ),
    deleteManual: (id: string) =>
      apiRequest<null>(
        `${BASE}/activities/${encodeURIComponent(id)}`,
        getToken,
        { method: "DELETE" },
      ),
    getConnection: () => apiRequest<Connection>(`${BASE}/connection`, getToken),
    connect: (request: ConnectRequest) =>
      // Connecting validates the key with Garmin first: allow more time than usual.
      apiRequest<Connection>(`${BASE}/connection`, getToken, {
        method: "POST",
        body: request,
        timeoutMs: 45000,
      }),
    disconnect: () =>
      apiRequest<null>(`${BASE}/connection`, getToken, { method: "DELETE" }),
    requestSync: () =>
      apiRequest<{ job: SyncJob; created: boolean }>(`${BASE}/sync`, getToken, {
        method: "POST",
      }),
    getJob: (id: string) =>
      apiRequest<SyncJob>(`${BASE}/sync/${encodeURIComponent(id)}`, getToken),
    history: (limit = 10) =>
      apiRequest<SyncJob[]>(`${BASE}/sync/history?limit=${limit}`, getToken),
  };
}

export type ActivitiesApi = ReturnType<typeof activitiesApi>;
