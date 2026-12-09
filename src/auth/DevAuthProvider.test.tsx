import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { isLocalPage, readDevAuthUrl } from "../config";
import { routes } from "../routes";
import { jsonResponse } from "../test/fetch";
import { fakeUsersBackend } from "../test/usersBackend";
import { type AuthContextValue, AuthenticationRequiredError, useAuth } from "./AuthContext";
import { DevAuthProvider } from "./DevAuthProvider";

const IDP = "http://localhost:8099";

function renderProvider(redirect = vi.fn()) {
  const captured = {} as { current: AuthContextValue };
  function Probe() {
    captured.current = useAuth();
    return null;
  }
  render(
    <DevAuthProvider devAuthUrl={IDP} redirect={redirect}>
      <Probe />
    </DevAuthProvider>,
  );
  return { auth: captured, redirect };
}

function stubIdp() {
  const mock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(init?.body as string) as { username: string };
    return Promise.resolve(jsonResponse(200, { access_token: `token-for-${body.username}` }));
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}

afterEach(() => {
  sessionStorage.clear();
});

describe("development sign-in", () => {
  it("only accepts a localhost identity provider URL", () => {
    expect(readDevAuthUrl({ VITE_DEV_AUTH_URL: "http://localhost:8099/" } as ImportMetaEnv)).toBe(
      "http://localhost:8099",
    );
    expect(readDevAuthUrl({ VITE_DEV_AUTH_URL: "http://127.0.0.1:8099" } as ImportMetaEnv)).toBe(
      "http://127.0.0.1:8099",
    );
    expect(readDevAuthUrl({ VITE_DEV_AUTH_URL: "https://idp.example.com" } as ImportMetaEnv)).toBeNull();
    expect(readDevAuthUrl({ VITE_DEV_AUTH_URL: "not a url" } as ImportMetaEnv)).toBeNull();
    expect(readDevAuthUrl({} as ImportMetaEnv)).toBeNull();
    expect(isLocalPage("localhost")).toBe(true);
    expect(isLocalPage("runcloud.example.com")).toBe(false);
  });

  it("starts signed out and sends sign-in to the development page", async () => {
    const { auth, redirect } = renderProvider();

    expect(auth.current.mode).toBe("dev");
    expect(auth.current.status).toBe("unauthenticated");
    await auth.current.login();
    expect(redirect).toHaveBeenCalledWith("/dev-sign-in");
  });

  it("gets a token for the username and uses it for API calls", async () => {
    const fetchMock = stubIdp();
    const { auth } = renderProvider();

    await act(() => auth.current.devSignIn!("ana", "Ana Runner"));

    expect(auth.current.status).toBe("authenticated");
    expect(auth.current.account).toEqual({ name: "Ana Runner", username: "ana" });
    await expect(auth.current.getAccessToken()).resolves.toBe("token-for-ana");
    expect(fetchMock).toHaveBeenCalledWith(
      `${IDP}/token`,
      expect.objectContaining({ method: "POST" }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1); // cached until close to expiry
  });

  it("keeps the session across reloads within the tab and clears it on sign-out", async () => {
    stubIdp();
    const first = renderProvider();
    await act(() => first.auth.current.devSignIn!("ana", ""));

    const reloaded = renderProvider();
    expect(reloaded.auth.current.status).toBe("authenticated");

    await act(() => reloaded.auth.current.logout());
    expect(reloaded.auth.current.status).toBe("unauthenticated");
    expect(reloaded.redirect).toHaveBeenCalledWith("/");
    await expect(reloaded.auth.current.getAccessToken()).rejects.toBeInstanceOf(
      AuthenticationRequiredError,
    );
  });

  it("explains when the test identity provider is not running", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))));
    const { auth } = renderProvider();

    await act(() => auth.current.devSignIn!("ana", "").catch(() => undefined));

    expect(auth.current.error).toContain("make up-devauth");
    expect(auth.current.status).toBe("unauthenticated");
  });

  it("signs in through the development page and opens the dashboard", async () => {
    const backend = fakeUsersBackend();
    const original = backend.fetchMock.getMockImplementation()!;
    backend.fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) =>
      (input instanceof Request ? input.url : input.toString()).startsWith(IDP)
        ? Promise.resolve(jsonResponse(200, { access_token: "dev-token" }))
        : original(input, init),
    );
    const router = createMemoryRouter(routes, { initialEntries: ["/dev-sign-in"] });
    render(
      <DevAuthProvider devAuthUrl={IDP} redirect={vi.fn()}>
        <RouterProvider router={router} />
      </DevAuthProvider>,
    );

    expect(screen.getByRole("note")).toHaveTextContent("Development sign-in");
    const form = screen.getByLabelText("Username").closest("form")!;
    await userEvent.type(within(form).getByLabelText("Username"), "ana");
    await userEvent.click(within(form).getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: /Welcome/ })).toBeInTheDocument();
    expect(backend.state.authorization).toContain("Bearer dev-token");
  });

  it("does not offer the development page in Entra or unconfigured mode", () => {
    const router = createMemoryRouter(routes, { initialEntries: ["/dev-sign-in"] });
    render(<RouterProvider router={router} />);

    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });
});
