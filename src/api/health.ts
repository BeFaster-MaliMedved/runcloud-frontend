import type { BackendService, ReadinessReport, ServiceHealth } from "../types/health";
import { ApiTimeoutError, getJson } from "./client";

function isReadinessReport(body: unknown): body is ReadinessReport {
  return typeof body === "object" && body !== null && "status" in body && "checks" in body;
}

/** Calls the service's readiness endpoint through Kong and classifies the result. */
export async function checkServiceHealth(
  service: BackendService,
  timeoutMs = 5000,
): Promise<ServiceHealth> {
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);

  try {
    const response = await getJson(`${service.prefix}/health/ready`, timeoutMs);
    if (response.ok) {
      return {
        service,
        state: "operational",
        httpStatus: response.status,
        latencyMs: elapsed(),
        detail: "Service and database reachable",
      };
    }
    if (isReadinessReport(response.body)) {
      const failing = Object.entries(response.body.checks)
        .filter(([, check]) => check.status === "down")
        .map(([name]) => name);
      return {
        service,
        state: "not_ready",
        httpStatus: response.status,
        latencyMs: elapsed(),
        detail: failing.length ? `Unavailable: ${failing.join(", ")}` : "Service not ready",
      };
    }
    return {
      service,
      state: "unreachable",
      httpStatus: response.status,
      latencyMs: elapsed(),
      detail: `Gateway returned HTTP ${response.status}`,
    };
  } catch (error) {
    return {
      service,
      state: "unreachable",
      httpStatus: null,
      latencyMs: null,
      detail: error instanceof ApiTimeoutError ? "Request timed out" : "Gateway unreachable",
    };
  }
}
