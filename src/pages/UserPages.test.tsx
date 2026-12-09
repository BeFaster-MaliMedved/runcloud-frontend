import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "../test/auth";
import { fakeUsersBackend } from "../test/usersBackend";

describe("onboarding", () => {
  it("sends new users to onboarding and saves their preferences", async () => {
    const backend = fakeUsersBackend({ onboarded: false });
    const { router } = renderApp("/dashboard");

    expect(await screen.findByRole("heading", { name: "Tell us how you like to run" })).toBeInTheDocument();
    await userEvent.click(screen.getByText("Intermediate"));
    await userEvent.click(screen.getByLabelText("Tuesday"));
    await userEvent.click(screen.getByLabelText("Saturday"));
    await userEvent.selectOptions(screen.getByLabelText("Long-run day"), "Saturday");
    await userEvent.click(screen.getByRole("button", { name: "Save and continue" }));

    expect(await screen.findByRole("heading", { name: /Welcome/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/dashboard");
    expect(backend.state.preferences).toMatchObject({
      experience_level: "intermediate",
      training_days: [2, 6],
      long_run_day: 6,
    });
    expect(backend.state.profile.onboarding_completed).toBe(true);
  });

  it("can be skipped", async () => {
    const backend = fakeUsersBackend({ onboarded: false });
    renderApp("/onboarding");

    await userEvent.click(await screen.findByRole("button", { name: "Skip for now" }));

    expect(await screen.findByRole("heading", { name: /Welcome/ })).toBeInTheDocument();
    expect(backend.state.profile.onboarding_completed).toBe(true);
  });
});

describe("settings", () => {
  it("rejects more runs per week than training days before calling the API", async () => {
    const backend = fakeUsersBackend();
    renderApp("/settings");

    await userEvent.click(await screen.findByLabelText("Monday"));
    await userEvent.selectOptions(screen.getByLabelText("Runs per week"), "3");
    await userEvent.click(screen.getByRole("button", { name: "Save preferences" }));

    expect(screen.getByRole("alert")).toHaveTextContent("cannot exceed the number of training days");
    expect(backend.fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining("/preferences"),
      expect.objectContaining({ method: "PUT" }),
    );
  });

  it("updates the display name", async () => {
    const backend = fakeUsersBackend();
    renderApp("/settings");

    const name = await screen.findByLabelText("Display name");
    await userEvent.clear(name);
    await userEvent.type(name, "Marko");
    await userEvent.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
    expect(backend.state.profile.display_name).toBe("Marko");
  });

  it("shows API errors such as an unavailable service", async () => {
    fakeUsersBackend();
    const { jsonResponse } = await import("../test/fetch");
    const { vi } = await import("vitest");
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(jsonResponse(503, { error: { code: "service_unavailable", message: "x" } })),
      ),
    );
    renderApp("/settings");

    expect(await screen.findByRole("alert")).toHaveTextContent("temporarily unavailable");
  });
});

describe("availability", () => {
  it("adds, lists and deletes unavailable periods using date inputs", async () => {
    const backend = fakeUsersBackend();
    renderApp("/availability");

    await screen.findByText("No unavailable periods.");
    await userEvent.type(screen.getByLabelText("From"), "2027-03-10");
    await userEvent.type(screen.getByLabelText("To (inclusive)"), "2027-03-14");
    await userEvent.type(screen.getByLabelText("Reason (optional)"), "Holiday");
    await userEvent.click(screen.getByRole("button", { name: "Add period" }));

    const item = await screen.findByText("2027-03-10 → 2027-03-14");
    expect(within(item.closest("li")!).getByText("Holiday")).toBeInTheDocument();
    expect(backend.state.periods).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: "Delete 2027-03-10 to 2027-03-14" }));
    expect(await screen.findByText("No unavailable periods.")).toBeInTheDocument();
    expect(backend.state.periods).toHaveLength(0);
  });

  it("validates the date range", async () => {
    fakeUsersBackend();
    renderApp("/availability");

    await screen.findByText("No unavailable periods.");
    await userEvent.type(screen.getByLabelText("From"), "2027-03-10");
    await userEvent.type(screen.getByLabelText("To (inclusive)"), "2027-03-01");
    await userEvent.click(screen.getByRole("button", { name: "Add period" }));

    expect(screen.getByRole("alert")).toHaveTextContent("on or after the start date");
  });

  it("reports overlapping periods from the server", async () => {
    const backend = fakeUsersBackend();
    backend.state.periods.push({ id: "p-0", start_date: "2027-05-01", end_date: "2027-05-10", reason: null });
    renderApp("/availability");

    await screen.findByText("2027-05-01 → 2027-05-10");
    await userEvent.type(screen.getByLabelText("From"), "2027-05-09");
    await userEvent.type(screen.getByLabelText("To (inclusive)"), "2027-05-12");
    await userEvent.click(screen.getByRole("button", { name: "Add period" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Overlaps an existing");
  });
});
