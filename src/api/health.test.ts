import { describe, expect, it, vi } from "vitest";

import { jsonResponse, readyBody, stubFetch } from "../test/fetch";
import { checkServiceHealth } from "./health";

const SERVICE = { id: "users", name: "User Service", prefix: "/api/users" };

describe("checkServiceHealth", () => {
  it("reports operational for HTTP 200", async () => {
    stubFetch(() => Promise.resolve(jsonResponse(200, readyBody("user-service", "up"))));

    const health = await checkServiceHealth(SERVICE);

    expect(health.state).toBe("operational");
    expect(health.httpStatus).toBe(200);
    expect(health.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("reports not ready with the failing dependency for a readiness 503", async () => {
    stubFetch(() => Promise.resolve(jsonResponse(503, readyBody("user-service", "down"))));

    const health = await checkServiceHealth(SERVICE);

    expect(health).toMatchObject({
      state: "not_ready",
      httpStatus: 503,
      detail: "Unavailable: database",
    });
  });

  it("reports a timeout when the gateway does not answer in time", async () => {
    vi.useFakeTimers();
    stubFetch(
      () =>
        new Promise<Response>((_, reject) => {
          // Reject like fetch does when its AbortSignal fires.
          setTimeout(() => {
            reject(new DOMException("aborted", "AbortError"));
          }, 50);
        }),
    );

    const pending = checkServiceHealth(SERVICE, 10);
    await vi.advanceTimersByTimeAsync(60);
    const health = await pending;
    vi.useRealTimers();

    expect(health).toMatchObject({ state: "unreachable", detail: "Request timed out" });
  });
});
