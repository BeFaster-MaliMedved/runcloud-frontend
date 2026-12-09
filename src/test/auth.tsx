import { render } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { vi } from "vitest";

import { AuthContext, type AuthContextValue } from "../auth/AuthContext";
import { routes } from "../routes";

/** A fake AuthContext: no MSAL, no Microsoft calls. */
export function fakeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    mode: "entra",
    status: "authenticated",
    account: { name: "Test Runner", username: "runner@example.com" },
    error: null,
    login: vi.fn(() => Promise.resolve()),
    register: vi.fn(() => Promise.resolve()),
    logout: vi.fn(() => Promise.resolve()),
    getAccessToken: vi.fn(() => Promise.resolve("test-access-token")),
    ...overrides,
  };
}

/** Renders the real route tree at `path` with the given auth state. */
export function renderApp(path: string, auth: AuthContextValue = fakeAuth()) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const result = render(
    <AuthContext value={auth}>
      <RouterProvider router={router} />
    </AuthContext>,
  );
  return { ...result, router, auth };
}
