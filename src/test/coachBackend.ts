import { vi } from "vitest";

import type { ChatMessage, Conversation, ContextSummary, Feedback, Proposal } from "../domain/coach";
import type { Workout } from "../domain/training";
import { jsonResponse } from "./fetch";

const ROOT = "/api/coach/v1";

function error(status: number, code: string, message: string) {
  return jsonResponse(status, { error: { code, message } });
}

const SUMMARY: ContextSummary = {
  sources: { profile: "not_requested", plan: "ok", activities: "unavailable", feedback: "none" },
  race: "City 10K",
  race_date: "2027-02-01",
  weeks_to_race: 7.4,
  plan_id: "plan-1",
  plan_version: 4,
  current_week: 3,
  total_weeks: 10,
  upcoming_workouts: 5,
  recent_activities: 0,
  last_run: null,
  workout_ids: ["w-1"],
  activity_ids: [],
};

function workout(date: string, overrides: Partial<Workout> = {}): Workout {
  return {
    id: "w-1",
    date,
    type: "tempo",
    title: "Tempo run",
    description: "",
    distance_m: 8000,
    duration_s: null,
    pace: { min_s_per_km: 290, max_s_per_km: 300 },
    intensity: "hard",
    segments: [],
    status: "planned",
    completion: null,
    ...overrides,
  };
}

export function makeProposal(overrides: Partial<Proposal> = {}): Proposal {
  return {
    id: "p-1",
    status: "ready_for_review",
    conversation_id: "c-1",
    source_message_id: "m-1",
    plan_id: "plan-1",
    base_version: 4,
    schema_version: 1,
    summary: "Move Tempo run from Wednesday to Thursday.",
    operations: [{ op: "reschedule", workout_id: "w-1", new_date: "2026-12-17" }],
    assumptions: ["Wednesday = 2026-12-16"],
    conflicts: [],
    validation: {
      valid: true,
      errors: [],
      warnings: [{ code: "not_training_day", severity: "warning", message: "Thursday is not one of your training days.", date: null, workout_ids: [] }],
      changes: [{ op: "reschedule", workout_id: "w-1", before: workout("2026-12-16"), after: workout("2026-12-17") }],
      current_version: 4,
    },
    last_error: null,
    created_at: "2026-12-10T10:00:00Z",
    expires_at: "2026-12-11T10:00:00Z",
    approved_at: null,
    decided_at: null,
    applied_version: null,
    can_regenerate: false,
    ...overrides,
  };
}

/** A fake AI Coach Service (plus one activity) behind fetch, with controllable outcomes. */
export function fakeCoachBackend() {
  let counter = 0;
  const next = (prefix: string) => `${prefix}-${String(++counter)}`;
  const state = {
    conversations: [] as Conversation[],
    messages: [] as ChatMessage[],
    proposals: {} as Record<string, Proposal>,
    feedback: [] as Feedback[],
    /** The next send fails like an unavailable LLM (the message is kept). */
    failNextSend: false,
    /** Accepting answers 409 stale (the plan changed meanwhile). */
    staleOnAccept: false,
    /** Holds every send until release() is called. */
    holdSends: false,
    held: [] as (() => void)[],
    requests: [] as { method: string; path: string; body: unknown }[],
  };

  const message = (conversationId: string, role: ChatMessage["role"], content: string, extra: Partial<ChatMessage> = {}): ChatMessage => {
    const created: ChatMessage = {
      id: next("m"),
      conversation_id: conversationId,
      role,
      content,
      status: "complete",
      intent: role === "assistant" ? "general_question" : null,
      reply_to_id: null,
      proposal_id: null,
      provider: role === "assistant" ? "mock" : null,
      model: role === "assistant" ? "runcloud-mock-coach-v1" : null,
      error_code: null,
      total_tokens: 0,
      duration_ms: 5,
      context: null,
      created_at: "2026-12-10T10:00:00Z",
      ...extra,
    };
    state.messages.push(created);
    return created;
  };

  const addConversation = (title: string): Conversation => {
    const conversation = { id: next("c"), title, created_at: "2026-12-10T09:00:00Z", updated_at: "2026-12-10T09:00:00Z", archived_at: null };
    state.conversations.unshift(conversation);
    return conversation;
  };

  const send = (conversationId: string, body: { content: string; client_message_id: string }): Response => {
    const existing = state.messages.find((m) => m.role === "user" && m.content === body.content && m.conversation_id === conversationId);
    const user = existing ?? message(conversationId, "user", body.content);
    if (state.failNextSend) {
      state.failNextSend = false;
      message(conversationId, "assistant", "Sorry, I couldn't answer right now. Your plan has not been changed. Please try again.", { status: "error", error_code: "provider_timeout", reply_to_id: user.id });
      return error(503, "llm_unavailable", "The AI coach is unavailable right now. Your plan has not been changed; your message was saved and you can retry.");
    }
    let proposal: Proposal | null = null;
    let reply = "This week: Tempo run on Wednesday, long run on Saturday.";
    if (/can'?t run|new proposal/i.test(body.content)) {
      proposal = makeProposal({ id: next("p"), conversation_id: conversationId, source_message_id: user.id });
      state.proposals[proposal.id] = proposal;
      reply = proposal.summary;
    }
    const assistant = message(conversationId, "assistant", reply, {
      reply_to_id: user.id,
      intent: proposal ? "plan_modification" : "training_explanation",
      proposal_id: proposal?.id ?? null,
      context: { summary: SUMMARY, workout_refs: [{ id: "w-1", label: "Wed 2026-12-16 · Tempo run" }] },
    });
    return jsonResponse(201, { user_message: user, assistant_message: assistant, proposal, context: SUMMARY });
  };

  const handle = (method: string, url: URL, body: unknown): Response => {
    const path = url.pathname;
    state.requests.push({ method, path, body });
    if (path === "/api/activities/v1/activities/act-1") {
      return jsonResponse(200, {
        id: "act-1", source: "manual", external_id: null, name: null, activity_type: "running",
        start_time: "2026-12-09T07:00:00Z", local_start_time: "2026-12-09T08:00:00", local_date: "2026-12-09",
        utc_offset_minutes: 60, distance_m: 8000, moving_duration_s: 2640, elapsed_duration_s: 2700,
        average_pace_s_per_km: 330, average_heart_rate: 150, max_heart_rate: 170, elevation_gain_m: null,
        calories: null, editable: true, created_at: "2026-12-09T09:00:00Z", updated_at: "2026-12-09T09:00:00Z",
      });
    }
    if (!path.startsWith(ROOT)) {
      return jsonResponse(200, { status: "ok", service: "x", checks: {} });
    }
    const rest = path.slice(ROOT.length);
    if (rest === "/conversations" && method === "GET") {
      return jsonResponse(200, { items: state.conversations, total: state.conversations.length, page: 1, page_size: 30 });
    }
    if (rest === "/conversations" && method === "POST") {
      return jsonResponse(201, addConversation("New conversation"));
    }
    const conversation = /^\/conversations\/([^/]+)(\/messages)?$/.exec(rest);
    if (conversation) {
      const conversationId = conversation[1] ?? "";
      if (!state.conversations.some((c) => c.id === conversationId)) return error(404, "conversation_not_found", "Conversation not found.");
      if (conversation[2] && method === "GET") {
        return jsonResponse(200, { items: state.messages.filter((m) => m.conversation_id === conversationId), has_more: false });
      }
      if (conversation[2] && method === "POST") {
        const response = send(conversationId, body as { content: string; client_message_id: string });
        if (state.holdSends) {
          return new Promise<Response>((resolve) => state.held.push(() => { resolve(response); })) as unknown as Response;
        }
        return response;
      }
      if (method === "DELETE") {
        state.conversations = state.conversations.filter((c) => c.id !== conversationId);
        return new Response(null, { status: 204 });
      }
    }
    const proposal = /^\/proposals\/([^/]+)(?:\/(accept|reject|revalidate))?$/.exec(rest);
    if (proposal) {
      const current = state.proposals[proposal[1] ?? ""];
      if (!current) return error(404, "proposal_not_found", "Proposal not found.");
      if (proposal[2] === "accept") {
        if (state.staleOnAccept) {
          state.proposals[current.id] = { ...current, status: "stale", can_regenerate: true, last_error: "The plan has changed." };
          return error(409, "proposal_stale", "Your plan changed after this proposal was made, so it was not applied. Ask the coach again and it will make a new proposal from your current plan.");
        }
        state.proposals[current.id] = { ...current, status: "accepted", applied_version: 5, approved_at: "2026-12-10T10:05:00Z" };
      } else if (proposal[2] === "reject") {
        state.proposals[current.id] = { ...current, status: "rejected" };
      }
      return jsonResponse(200, state.proposals[current.id]);
    }
    if (rest === "/feedback" && method === "GET") {
      const items = state.feedback.filter((f) => f.activity_id === url.searchParams.get("activity_id"));
      return jsonResponse(200, { items, total: items.length, page: 1, page_size: 20 });
    }
    if (rest === "/feedback" && method === "POST") {
      const input = body as Feedback;
      const created: Feedback = { ...input, id: next("f"), workout_id: null, activity_date: "2026-12-09", difficulty: null, created_at: "", updated_at: "" };
      state.feedback.push(created);
      return jsonResponse(201, created);
    }
    return error(404, "not_found", `fake coach backend: ${method} ${path}`);
  };

  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const method = init?.method ?? "GET";
    const body: unknown = init?.body ? JSON.parse(init.body as string) : undefined;
    return Promise.resolve(handle(method, url, body));
  });
  vi.stubGlobal("fetch", fetchMock);

  return {
    state,
    fetchMock,
    addConversation,
    message,
    release: () => {
      const held = state.held.splice(0);
      held.forEach((resolve) => {
        resolve();
      });
    },
  };
}
