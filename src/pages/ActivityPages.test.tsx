import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { fakeActivitiesBackend, makeActivity } from "../test/activitiesBackend";
import { renderApp } from "../test/auth";

describe("activity history", () => {
  it("shows an empty state with links to connect or add a run", async () => {
    fakeActivitiesBackend();
    renderApp("/activities");

    expect(await screen.findByText("No activities yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Connect Garmin or demo data" })).toHaveAttribute("href", "/garmin");
  });

  it("lists activities with formatted metrics and source badges", async () => {
    fakeActivitiesBackend({
      activities: [
        makeActivity(),
        makeActivity({ id: "a-2", source: "demo", name: "Easy Run", distance_m: 5000, average_heart_rate: null }),
      ],
    });
    renderApp("/activities");

    const row = (await screen.findByRole("link", { name: "Morning Run" })).closest("tr");
    expect(row).not.toBeNull();
    const cells = within(row as HTMLElement);
    expect(cells.getByText("10.00 km")).toBeInTheDocument();
    expect(cells.getByText("50:00")).toBeInTheDocument();
    expect(cells.getByText("5:00 /km")).toBeInTheDocument();
    expect(cells.getByText("Garmin")).toBeInTheDocument();
    const demoRow = screen.getByRole("link", { name: "Easy Run" }).closest("tr") as HTMLElement;
    expect(within(demoRow).getByText("Demo")).toBeInTheDocument();
    expect(within(demoRow).getByText("–")).toBeInTheDocument();
  });

  it("paginates and sorts through the API", async () => {
    const activities = Array.from({ length: 25 }, (_, i) =>
      makeActivity({ id: `a-${String(i)}`, name: `Run ${String(i)}`, distance_m: 1000 * (i + 1) }),
    );
    const backend = fakeActivitiesBackend({ activities });
    renderApp("/activities");

    expect(await screen.findByText(/25 activities · page 1 of 2/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText(/page 2 of 2/)).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(6); // header + 5

    await userEvent.selectOptions(screen.getByLabelText("Sort"), "Longest first");
    expect(await screen.findByText(/page 1 of 2/)).toBeInTheDocument();
    const lastList = backend.state.requests.filter((r) => r.path === "/activities").at(-1);
    expect(lastList?.query).toContain("sort_by=distance");
    expect(lastList?.query).toContain("order=desc");
    expect(lastList?.query).toContain("page=1");
    expect(await screen.findByRole("link", { name: "Run 24" })).toBeInTheDocument();
  });
});

describe("manual entry", () => {
  it("shows the pace while typing and creates the run", async () => {
    const backend = fakeActivitiesBackend();
    const { router } = renderApp("/activities/new");

    await userEvent.type(await screen.findByLabelText("Distance (km)"), "10");
    await userEvent.type(screen.getByLabelText("Duration"), "50:00");
    expect(screen.getByText("5:00 /km")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Name (optional)"), "Lunch loop");
    await userEvent.click(screen.getByRole("button", { name: "Save run" }));

    expect(await screen.findByRole("heading", { name: /Lunch loop/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/activities/m-1");
    expect(backend.state.requests.find((r) => r.method === "POST")?.body).toMatchObject({
      distance_m: 10000,
      duration_s: 3000,
      name: "Lunch loop",
      average_heart_rate: null,
    });
  });

  it.each([
    ["", "50:00", "Distance must be between"],
    ["10", "fifty", "Enter the duration"],
    ["10", "10:00", "faster than 2:00 /km"],
  ])("rejects distance %j and duration %j before calling the API", async (distance, duration, message) => {
    const backend = fakeActivitiesBackend();
    renderApp("/activities/new");

    if (distance) {
      await userEvent.type(await screen.findByLabelText("Distance (km)"), distance);
    }
    await userEvent.type(await screen.findByLabelText("Duration"), duration);
    await userEvent.click(screen.getByRole("button", { name: "Save run" }));

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(backend.state.requests.some((r) => r.method === "POST")).toBe(false);
  });
});

describe("activity details", () => {
  it("shows imported activities read-only", async () => {
    fakeActivitiesBackend({ activities: [makeActivity()] });
    renderApp("/activities/a-1");

    expect(await screen.findByText("Imported from Garmin Connect.", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("150 / 172 bpm")).toBeInTheDocument();
    expect(screen.getByText("2026-12-05 07:30 (UTC+01:00)")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
  });

  it("edits and deletes manual activities", async () => {
    const backend = fakeActivitiesBackend({
      activities: [
        makeActivity({ id: "m-1", source: "manual", external_id: null, editable: true, name: "Track" }),
      ],
    });
    const { router } = renderApp("/activities/m-1");

    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    const duration = screen.getByLabelText("Duration");
    await userEvent.clear(duration);
    await userEvent.type(duration, "55:00");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("5:30 /km")).toBeInTheDocument();

    vi.spyOn(window, "confirm").mockReturnValue(true);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("heading", { name: "Activities" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/activities");
    expect(backend.state.activities).toHaveLength(0);
  });

  it("reports activities that do not exist", async () => {
    fakeActivitiesBackend();
    renderApp("/activities/missing");

    expect(await screen.findByRole("alert")).toHaveTextContent("Activity not found.");
  });
});

describe("Garmin connection", () => {
  it("connects demo data, follows the initial sync and shows the result", async () => {
    const backend = fakeActivitiesBackend();
    renderApp("/garmin");

    expect(await screen.findByText("Not connected")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Demo scenario"), "empty");
    await userEvent.click(screen.getByRole("button", { name: "Use demo data" }));

    expect(await screen.findByText("Sync finished: 12 new, 0 updated.")).toBeInTheDocument();
    expect(screen.getByText("Demo data")).toBeInTheDocument();
    expect(screen.getByText(/Demo scenario: empty/)).toBeInTheDocument();
    expect(backend.state.requests.find((r) => r.method === "POST")?.body).toEqual({
      provider: "demo",
      scenario: "empty",
    });
    expect(await screen.findByLabelText("Sync Completed")).toBeInTheDocument();
  });

  it("sends the Personal API key only to the connect endpoint and shows rejections", async () => {
    const backend = fakeActivitiesBackend();
    renderApp("/garmin");

    const input = await screen.findByLabelText("Garmin Personal API key");
    expect(input).toHaveAttribute("type", "password");
    await userEvent.type(input, "wrong-key-123");
    await userEvent.click(screen.getByRole("button", { name: "Connect Garmin" }));
    expect(await screen.findByText("Garmin rejected the Personal API key.")).toBeInTheDocument();

    await userEvent.clear(input);
    await userEvent.type(input, "valid-garmin-key");
    await userEvent.click(screen.getByRole("button", { name: "Connect Garmin" }));
    expect(await screen.findByText("Garmin Connect Personal API", { exact: false })).toBeInTheDocument();
    const withKey = backend.state.requests.filter((r) => JSON.stringify(r.body ?? "").includes("garmin-key"));
    expect(withKey.every((r) => r.method === "POST" && r.path === "/connection")).toBe(true);
    expect(screen.queryByDisplayValue("valid-garmin-key")).not.toBeInTheDocument();
  });

  it("runs a manual sync and shows failures", async () => {
    const backend = fakeActivitiesBackend({
      connection: { status: "connected", provider: "demo", demo: true, scenario: "normal" },
    });
    backend.state.jobOutcome = { status: "failed", error_summary: "Demo: Garmin rate limit reached." };
    renderApp("/garmin");

    await userEvent.click(await screen.findByRole("button", { name: "Sync now" }));

    expect(await screen.findByLabelText("Sync Failed")).toHaveTextContent("Demo: Garmin rate limit reached.");
  });

  it("reports runs removed because they were deleted in Garmin", async () => {
    const backend = fakeActivitiesBackend({
      connection: { status: "connected", provider: "garmin_personal" },
    });
    backend.state.jobOutcome = { status: "completed", imported_count: 0, deleted_count: 2 };
    renderApp("/garmin");

    await userEvent.click(await screen.findByRole("button", { name: "Sync now" }));

    expect(await screen.findByText("Sync finished: 0 new, 0 updated, 2 removed.")).toBeInTheDocument();
    expect(await screen.findByLabelText("Sync Completed")).toHaveTextContent("2 removed");
  });

  it("explains when reconnection is required and disables sync", async () => {
    fakeActivitiesBackend({
      connection: {
        status: "reauthorization_required",
        provider: "garmin_personal",
        last_error: "Garmin rejected the Personal API key (wrong, expired or deleted).",
      },
    });
    renderApp("/garmin");

    expect(await screen.findByText("Reconnection required")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sync now" })).toBeDisabled();
    expect(screen.getByLabelText("Garmin Personal API key")).toBeInTheDocument();
  });

  it("disconnects", async () => {
    const backend = fakeActivitiesBackend({
      connection: { status: "connected", provider: "demo", demo: true },
    });
    renderApp("/garmin");

    await userEvent.click(await screen.findByRole("button", { name: "Disconnect" }));

    expect(await screen.findByText("Not connected")).toBeInTheDocument();
    expect(backend.state.connection.status).toBe("not_connected");
  });
});
