import type { Preferences, Profile, Unavailability } from "../domain/users";
import { jsonResponse } from "./fetch";
import { vi } from "vitest";

/** In-memory fake of the User Service endpoints behind Kong, for page tests. */
export function fakeUsersBackend(initial: { onboarded?: boolean } = {}) {
  const state = {
    profile: {
      id: "u-1",
      display_name: "Test Runner",
      email: "runner@example.com",
      onboarding_completed: initial.onboarded ?? true,
      onboarding_completed_at: initial.onboarded === false ? null : "2026-12-01T10:00:00Z",
      created_at: "2026-12-01T10:00:00Z",
      updated_at: "2026-12-01T10:00:00Z",
    } as Profile,
    preferences: {
      experience_level: null,
      training_days: [],
      long_run_day: null,
      weekly_run_count: null,
      distance_unit: "km",
      updated_at: "2026-12-01T10:00:00Z",
    } as Preferences,
    periods: [] as Unavailability[],
    authorization: [] as (string | null)[],
  };

  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : input.toString();
    const method = init?.method ?? "GET";
    const headers = new Headers(init?.headers);
    state.authorization.push(headers.get("Authorization"));
    const body: unknown = init?.body ? JSON.parse(init.body as string) : undefined;
    const path = url.replace("http://localhost:8000/api/users/v1/me", "");

    if (url.includes("/health/")) {
      return Promise.resolve(jsonResponse(200, { status: "ok", service: "x", checks: {} }));
    }
    if (path === "" && method === "GET") {
      return Promise.resolve(jsonResponse(200, state.profile));
    }
    if (path === "" && method === "PATCH") {
      const update = body as { display_name?: string; onboarding_completed?: boolean };
      state.profile = {
        ...state.profile,
        ...(update.display_name ? { display_name: update.display_name } : {}),
        ...(update.onboarding_completed ? { onboarding_completed: true } : {}),
      };
      return Promise.resolve(jsonResponse(200, state.profile));
    }
    if (path === "/preferences" && method === "GET") {
      return Promise.resolve(jsonResponse(200, state.preferences));
    }
    if (path === "/preferences" && method === "PUT") {
      // Like the real API (extra="forbid"): unknown fields are a validation error.
      const allowed = ["experience_level", "training_days", "long_run_day", "weekly_run_count", "distance_unit"];
      const extra = Object.keys(body as object).filter((key) => !allowed.includes(key));
      if (extra.length > 0) {
        return Promise.resolve(
          jsonResponse(422, {
            error: {
              code: "validation_error",
              message: "Request validation failed.",
              details: extra.map(() => ({ msg: "Extra inputs are not permitted" })),
            },
          }),
        );
      }
      state.preferences = { ...(body as Preferences), updated_at: "2026-12-09T10:00:00Z" };
      return Promise.resolve(jsonResponse(200, state.preferences));
    }
    if (path === "/unavailability" && method === "GET") {
      return Promise.resolve(jsonResponse(200, state.periods));
    }
    if (path === "/unavailability" && method === "POST") {
      const input = body as Omit<Unavailability, "id">;
      const clash = state.periods.find(
        (p) => p.start_date <= input.end_date && p.end_date >= input.start_date,
      );
      if (clash) {
        return Promise.resolve(
          jsonResponse(409, {
            error: { code: "conflict", message: "Overlaps an existing unavailability period." },
          }),
        );
      }
      const created = { id: `p-${String(state.periods.length + 1)}`, ...input };
      state.periods.push(created);
      return Promise.resolve(jsonResponse(201, created));
    }
    if (path.startsWith("/unavailability/") && method === "DELETE") {
      state.periods = state.periods.filter((p) => p.id !== path.split("/")[2]);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return Promise.resolve(jsonResponse(404, { error: { code: "not_found", message: "Not found" } }));
  });
  vi.stubGlobal("fetch", fetchMock);
  return { state, fetchMock };
}
