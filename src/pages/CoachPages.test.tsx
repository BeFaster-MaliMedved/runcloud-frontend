import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { renderApp } from "../test/auth";
import { fakeCoachBackend } from "../test/coachBackend";

async function ask(text: string) {
  await userEvent.type(screen.getByLabelText("Message to the coach"), text);
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
}

describe("AI coach chat", () => {
  it("starts a conversation, shows the thinking state, the answer and the context used", async () => {
    const backend = fakeCoachBackend();
    backend.state.holdSends = true;
    const { router } = renderApp("/coach");

    expect(await screen.findByText("No conversations yet.")).toBeInTheDocument();
    await ask("What is my plan for this week?");
    expect(await screen.findByText("The coach is thinking…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
    backend.release();

    expect(await screen.findByText(/This week: Tempo run on Wednesday/)).toBeInTheDocument();
    await waitFor(() => {
      expect(router.state.location.pathname).toMatch(/^\/coach\/c-/);
    });
    const context = screen.getByLabelText("Context used");
    expect(within(context).getByText(/City 10K · 7.4 weeks to go/)).toBeInTheDocument();
    expect(within(context).getByText("Week 3 of 10")).toBeInTheDocument();
    expect(within(context).getByText("activities unavailable")).toBeInTheDocument();
    // Workout references link to the workout in the plan.
    expect(screen.getByRole("link", { name: "Wed 2026-12-16 · Tempo run" })).toHaveAttribute("href", "/plan/plan-1/workouts/w-1");
    const sent = backend.state.requests.find((r) => r.method === "POST" && r.path.endsWith("/messages"));
    expect(sent?.body).toMatchObject({ content: "What is my plan for this week?", time_zone: expect.any(String) as string });
  });

  it("switches between conversations and shows their history", async () => {
    const backend = fakeCoachBackend();
    const first = backend.addConversation("Race questions");
    const second = backend.addConversation("Knee and schedule");
    backend.message(first.id, "user", "How many weeks until my race?");
    backend.message(first.id, "assistant", "About 7 weeks.");
    backend.message(second.id, "user", "Can I move Friday?");
    renderApp(`/coach/${first.id}`);

    expect(await screen.findByText("About 7 weeks.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Knee and schedule" }));
    expect(await screen.findByText("Can I move Friday?")).toBeInTheDocument();
    expect(screen.queryByText("About 7 weeks.")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Knee and schedule" })).toHaveAttribute("aria-current", "page");
  });

  it("shows a useful error when the coach is unavailable and retries the same message", async () => {
    const backend = fakeCoachBackend();
    backend.state.failNextSend = true;
    renderApp("/coach");
    await ask("What is my plan for this week?");

    expect(await screen.findByText(/The AI coach is unavailable right now/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(/This week: Tempo run on Wednesday/)).toBeInTheDocument();
    const sends = backend.state.requests.filter((r) => r.method === "POST" && r.path.endsWith("/messages"));
    expect(sends).toHaveLength(2);
    const [failed, retried] = sends.map((r) => r.body as { client_message_id: string });
    expect(retried?.client_message_id).toBe(failed?.client_message_id);
    expect(backend.state.conversations).toHaveLength(1);
  });
});

describe("proposals", () => {
  it("previews the change and applies it only when accepted, then links to the plan", async () => {
    const backend = fakeCoachBackend();
    const { router } = renderApp("/coach");
    await ask("I can't run on Wednesday.");

    const card = await screen.findByRole("region", { name: "Proposed plan change" });
    expect(within(card).getByText("Ready for your review")).toBeInTheDocument();
    expect(within(card).getByText("Move")).toBeInTheDocument();
    expect(within(card).getAllByText(/Tempo run/).length).toBeGreaterThan(0);
    expect(within(card).getByText(/16 Dec/)).toBeInTheDocument();
    expect(within(card).getByText(/17 Dec/)).toBeInTheDocument();
    expect(within(card).getByText("Thursday is not one of your training days.")).toBeInTheDocument();
    expect(within(card).getByText(/Based on plan version 4/)).toBeInTheDocument();
    expect(backend.state.requests.some((r) => r.path.endsWith("/accept"))).toBe(false);

    await userEvent.click(within(card).getByRole("button", { name: "Accept change" }));
    expect(await within(card).findByText("Applied")).toBeInTheDocument();
    expect(within(card).getByText(/now version 5/)).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Version history (undo)" })).toHaveAttribute("href", "/plan/plan-1/history");
    await userEvent.click(within(card).getByRole("link", { name: "View the updated plan" }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/plan");
    });
  });

  it("rejects without applying anything", async () => {
    const backend = fakeCoachBackend();
    renderApp("/coach");
    await ask("I can't run on Wednesday.");
    const card = await screen.findByRole("region", { name: "Proposed plan change" });
    await userEvent.click(within(card).getByRole("button", { name: "Reject" }));
    expect(await within(card).findByText("Rejected")).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Accept change" })).not.toBeInTheDocument();
    expect(backend.state.requests.some((r) => r.path.endsWith("/accept"))).toBe(false);
  });

  it("explains a stale proposal and offers a new one based on the current plan", async () => {
    const backend = fakeCoachBackend();
    backend.state.staleOnAccept = true;
    renderApp("/coach");
    await ask("I can't run on Wednesday.");
    const card = await screen.findByRole("region", { name: "Proposed plan change" });
    await userEvent.click(within(card).getByRole("button", { name: "Accept change" }));

    expect(await within(card).findByText("Out of date")).toBeInTheDocument();
    expect(within(card).getByRole("alert")).toHaveTextContent(/Your plan changed after this proposal was made/);
    await userEvent.click(within(card).getByRole("button", { name: "Ask again with my current plan" }));
    await waitFor(() => {
      expect(screen.getAllByRole("region", { name: "Proposed plan change" })).toHaveLength(2);
    });
    const last = backend.state.requests.filter((r) => r.method === "POST" && r.path.endsWith("/messages")).at(-1);
    expect((last?.body as { content: string }).content).toMatch(/new proposal based on my current plan: I can't run on Wednesday/);
  });
});

describe("workout feedback", () => {
  it("submits perceived exertion and comments from the activity page", async () => {
    const backend = fakeCoachBackend();
    renderApp("/activities/act-1");
    const form = await screen.findByRole("form", { name: "Workout feedback" });
    await userEvent.selectOptions(within(form).getByLabelText("Perceived exertion (1–10)"), "8");
    await userEvent.click(within(form).getByLabelText("Harder than expected"));
    await userEvent.type(within(form).getByLabelText("Comments (optional)"), "Heavy legs");
    await userEvent.click(within(form).getByRole("button", { name: "Save feedback" }));

    expect(await screen.findByText(/your plan is not changed automatically/)).toBeInTheDocument();
    const post = backend.state.requests.find((r) => r.method === "POST" && r.path.endsWith("/feedback"));
    expect(post?.body).toEqual({ activity_id: "act-1", perceived_exertion: 8, felt: "harder", comment: "Heavy legs" });
    expect(screen.getByRole("button", { name: "Update feedback" })).toBeInTheDocument();
  });
});
