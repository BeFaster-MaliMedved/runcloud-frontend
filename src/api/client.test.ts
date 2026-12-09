import { describe, expect, it, vi } from "vitest";

import { jsonResponse } from "../test/fetch";
import { ApiError, apiRequest } from "./client";

describe("apiRequest", () => {
  it("sends the bearer token and JSON body through the gateway", async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(200, { ok: true })));
    vi.stubGlobal("fetch", fetchMock);

    await apiRequest("/api/users/v1/me", () => Promise.resolve("tok"), {
      method: "PATCH",
      body: { display_name: "Ana" },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/users/v1/me",
      expect.objectContaining({
        method: "PATCH",
        body: '{"display_name":"Ana"}',
        headers: expect.objectContaining({
          Authorization: "Bearer tok",
          "Content-Type": "application/json",
        }) as unknown,
      }),
    );
  });

  it("turns the backend error envelope into an ApiError with field messages", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(422, {
            error: {
              code: "validation_error",
              message: "Request validation failed.",
              details: [{ msg: "Value error, long_run_day must be one of training_days" }],
            },
          }),
        ),
      ),
    );

    const error = await apiRequest("/x", () => Promise.resolve("tok")).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(422);
    expect((error as ApiError).fieldErrors).toEqual(["long_run_day must be one of training_days"]);
  });

  it("returns null for 204 responses", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))));

    await expect(apiRequest("/x", () => Promise.resolve("t"), { method: "DELETE" })).resolves.toBeNull();
  });

  it("does not call the API when no token can be obtained", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest("/x", () => Promise.reject(new Error("no session")))).rejects.toThrow(
      "no session",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
