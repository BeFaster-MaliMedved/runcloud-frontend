export interface BackendService {
  id: string;
  name: string;
  /** Public gateway prefix, e.g. "/api/users". */
  prefix: string;
}

export type ServiceState = "operational" | "not_ready" | "unreachable";

export interface ServiceHealth {
  service: BackendService;
  state: ServiceState;
  httpStatus: number | null;
  latencyMs: number | null;
  detail: string;
}

/** Shape of GET <prefix>/health/ready returned by every RunCloud service. */
export interface ReadinessReport {
  status: "ok" | "unavailable";
  service: string;
  checks: Record<string, { status: "up" | "down"; latency_ms: number; error?: string | null }>;
}
