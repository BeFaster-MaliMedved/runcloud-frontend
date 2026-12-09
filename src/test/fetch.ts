import { vi } from "vitest";

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function readyBody(service: string, database: "up" | "down") {
  return {
    status: database === "up" ? "ok" : "unavailable",
    service,
    checks: {
      database: {
        status: database,
        latency_ms: 1.5,
        error: database === "down" ? "database connection failed" : null,
      },
    },
  };
}

/** Replaces global fetch with an implementation chosen per request URL. */
export function stubFetch(handler: (url: string) => Promise<Response>) {
  const mock = vi.fn((input: RequestInfo | URL) =>
    handler(input instanceof Request ? input.url : input.toString()),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}
