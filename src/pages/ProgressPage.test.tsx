import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renderApp } from "../test/auth";
import { fakeProgressBackend, sampleDashboard } from "../test/progressBackend";

// Only Date is faked: "today" is Thursday 2026-12-10 for the range presets.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 10, 12, 0));
});
afterEach(() => {
  vi.useRealTimers();
});

function table(name: string) {
  return within(screen.getByRole("table", { name }));
}

describe("Progress dashboard", () => {
  it("shows overview cards, charts, adherence and recent runs from the API", async () => {
    const backend = fakeProgressBackend();
    renderApp("/progress");

    const cards = within(await screen.findByRole("region", { name: "This week" }));
    expect(cards.getByText("15.0 km")).toBeInTheDocument();
    expect(cards.getByText("−25 % vs last week (20.0 km)")).toBeInTheDocument();
    expect(cards.getByText("5:20 min/km")).toBeInTheDocument();
    expect(cards.getByText("75 %")).toBeInTheDocument();
    expect(cards.getByText("3 of 4 workouts done")).toBeInTheDocument();

    // Charts carry a table view with the same data.
    expect(table("Weekly distance").getByRole("row", { name: "30 Nov 20.0 km 3" })).toBeInTheDocument();
    const pace = table("Average pace");
    expect(pace.getByRole("row", { name: "23 Nov – 0" })).toBeInTheDocument(); // no fake pace
    expect(pace.getByRole("row", { name: "7 Dec 5:20 min/km 2" })).toBeInTheDocument();
    expect(screen.getByText(/1 run\(s\) without recorded moving time/)).toBeInTheDocument();
    expect(screen.getByText(/not by itself proof of better fitness/)).toBeInTheDocument();
    expect(
      table("Planned vs actual distance").getByRole("row", { name: "30 Nov 24.0 km 20.0 km 2/3 1 1" }),
    ).toBeInTheDocument();

    const adherence = within(screen.getByRole("region", { name: "Training adherence" }));
    expect(adherence.getByLabelText("Adherence percentage")).toHaveTextContent("75 %");
    expect(adherence.getByText("Eligible scheduled workouts").nextSibling).toHaveTextContent("4");
    expect(adherence.getByText("Missed").nextSibling).toHaveTextContent("1");
    expect(adherence.getByText(/current streak 2 weeks/)).toBeInTheDocument();

    const runs = within(screen.getByRole("region", { name: "Runs in this period" }));
    expect(runs.getByRole("link", { name: "9 Dec · 10.0 km" })).toHaveAttribute("href", "/activities/a-1");
    expect(runs.getByText(/6:00 min\/km \(total time\)/)).toBeInTheDocument();
    expect(runs.getByText("latest 2 of 5")).toBeInTheDocument();

    expect(screen.getByRole("region", { name: "Analytics status" })).toHaveTextContent("Up to date");
    expect(backend.requests[0]?.authorization).toBe("Bearer test-access-token");
    // Default: the last 8 ISO weeks including the current one.
    expect(backend.requests[0]?.variables).toEqual({ from: "2026-10-19", to: "2026-12-10" });
  });

  it("switches between preset ranges and validates a custom range", async () => {
    const backend = fakeProgressBackend();
    renderApp("/progress");
    await screen.findByRole("region", { name: "This week" });

    await userEvent.click(screen.getByRole("button", { name: "Last 4 weeks" }));
    await waitFor(() => {
      expect(backend.requests.at(-1)?.variables).toEqual({ from: "2026-11-16", to: "2026-12-10" });
    });
    expect(screen.getByRole("button", { name: "Last 4 weeks" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Last 3 months" }));
    await waitFor(() => {
      expect(backend.requests.at(-1)?.variables).toEqual({ from: "2026-09-11", to: "2026-12-10" });
    });

    await userEvent.click(screen.getByRole("button", { name: "Custom" }));
    const from = screen.getByLabelText("From");
    await userEvent.clear(from);
    await userEvent.type(from, "2026-12-20");
    expect(screen.getByRole("alert")).toHaveTextContent("The end date must be on or after the start date.");
    expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();

    await userEvent.clear(from);
    await userEvent.type(from, "2026-06-01");
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => {
      expect(backend.requests.at(-1)?.variables).toEqual({ from: "2026-06-01", to: "2026-12-10" });
    });
  });

  it("shows a loading state, then the data", async () => {
    const backend = fakeProgressBackend();
    backend.hold = true;
    renderApp("/progress");
    expect(await screen.findByText("Loading your analytics…")).toBeInTheDocument();
    backend.release();
    expect(await screen.findByRole("region", { name: "This week" })).toBeInTheDocument();
  });

  it("shows an error with retry when the analytics cannot be loaded", async () => {
    const backend = fakeProgressBackend();
    backend.failWith = { graphql: "Unexpected error.", code: "INTERNAL" };
    renderApp("/progress");
    expect(await screen.findByRole("alert")).toHaveTextContent("The analytics could not be loaded.");

    backend.failWith = null;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("region", { name: "This week" })).toBeInTheDocument();
  });

  it("asks the user to sign in again when the token is rejected", async () => {
    const backend = fakeProgressBackend();
    backend.failWith = { status: 401 };
    renderApp("/progress");
    expect(await screen.findByRole("alert")).toHaveTextContent("Your session is no longer valid.");
  });

  it("shows an empty state for a new user", async () => {
    const empty = sampleDashboard();
    empty.progressOverview.hasData = false;
    fakeProgressBackend(empty);
    renderApp("/progress");
    expect(await screen.findByText("No analytics yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add a run" })).toHaveAttribute("href", "/activities/new");
    expect(screen.queryByRole("region", { name: "Training adherence" })).not.toBeInTheDocument();
  });

  it("explains when analytics are paused or still catching up", async () => {
    const paused = sampleDashboard();
    paused.progressOverview.sync = {
      ...paused.progressOverview.sync,
      state: "stalled",
      message: "Analytics updates are paused; recent runs and plan changes may be missing.",
    };
    fakeProgressBackend(paused);
    renderApp("/progress");
    const status = await screen.findByRole("region", { name: "Analytics status" });
    expect(status).toHaveTextContent("Paused");
    expect(status).toHaveTextContent("recent runs and plan changes may be missing");
    expect(status).toHaveTextContent("usually appear within a few seconds");
  });

  it("refreshes on demand, bypassing the cache", async () => {
    const backend = fakeProgressBackend();
    renderApp("/progress");
    await screen.findByRole("region", { name: "This week" });
    const before = backend.requests.length;
    await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => {
      expect(backend.requests.length).toBe(before + 1);
    });
  });

  it("cancels the previous request when the range changes", async () => {
    const backend = fakeProgressBackend();
    renderApp("/progress");
    await screen.findByRole("region", { name: "This week" });
    backend.hold = true;
    await userEvent.click(screen.getByRole("button", { name: "Last 4 weeks" }));
    await waitFor(() => {
      expect(backend.requests).toHaveLength(2);
    });
    const pending = backend.requests[1];
    await userEvent.click(screen.getByRole("button", { name: "Last 3 months" }));
    expect(pending?.signal?.aborted).toBe(true);
    backend.hold = false;
    backend.release();
  });
});
