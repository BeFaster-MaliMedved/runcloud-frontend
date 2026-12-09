import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { fakeAuth, renderApp } from "../test/auth";
import { fakeUsersBackend } from "../test/usersBackend";

describe("protected routes", () => {
  it("asks anonymous visitors to sign in instead of showing the page", async () => {
    const auth = fakeAuth({ status: "unauthenticated", account: null });
    renderApp("/settings", auth);

    expect(screen.getByRole("heading", { name: "Sign in to continue" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Settings" })).not.toBeInTheDocument();

    await userEvent.click(screen.getAllByRole("button", { name: "Sign in" })[1]!);
    expect(auth.login).toHaveBeenCalled();
  });

  it("shows a loading state while the session is restored", () => {
    renderApp("/dashboard", fakeAuth({ status: "loading", account: null }));

    expect(screen.getByRole("status")).toHaveTextContent("Signing you in");
  });

  it("explains when sign-in is not configured", () => {
    renderApp("/dashboard", fakeAuth({ status: "not-configured", account: null }));

    expect(screen.getByRole("alert")).toHaveTextContent("Sign-in is not configured");
  });

  it("renders the page for signed-in users with their token on API calls", async () => {
    const backend = fakeUsersBackend();
    renderApp("/settings");

    expect(await screen.findByRole("heading", { name: "Settings" })).toBeInTheDocument();
    expect(backend.state.authorization).toContain("Bearer test-access-token");
  });

  it("shows app navigation with upcoming areas and sign-out", async () => {
    fakeUsersBackend();
    const { auth } = renderApp("/dashboard");

    const nav = await screen.findByRole("navigation", { name: "Main" });
    for (const label of ["Dashboard", "Training Plan", "Activities", "Progress", "AI Coach", "Settings"]) {
      expect(nav).toHaveTextContent(label);
    }
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(auth.logout).toHaveBeenCalled();
  });

  it("sends signed-in visitors from the landing page to the dashboard", async () => {
    fakeUsersBackend();
    const { router } = renderApp("/");

    expect(await screen.findByRole("heading", { name: /Welcome/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/dashboard");
  });

  it("offers sign-in and sign-up on the landing page", async () => {
    fakeUsersBackend();
    const auth = fakeAuth({ status: "unauthenticated", account: null });
    renderApp("/", auth);

    await userEvent.click(screen.getByRole("button", { name: "Create a free account" }));
    expect(auth.register).toHaveBeenCalled();
  });
});
