import type { Issue, Workout } from "./training";

export type Intent =
  | "general_question"
  | "training_explanation"
  | "workout_feedback"
  | "plan_modification"
  | "clarification_required"
  | "unsupported";

export type SourceState = "ok" | "none" | "unavailable" | "not_requested";

export interface ContextSummary {
  sources: { profile: SourceState; plan: SourceState; activities: SourceState; feedback: SourceState };
  race: string | null;
  race_date: string | null;
  weeks_to_race: number | null;
  plan_id: string | null;
  plan_version: number | null;
  current_week: number | null;
  total_weeks: number | null;
  upcoming_workouts: number;
  recent_activities: number;
  last_run: string | null;
  workout_ids: string[];
  activity_ids: string[];
}

export interface MessageContext {
  summary?: ContextSummary;
  workout_refs?: { id: string; label: string }[];
  assumptions?: string[];
  missing_information?: string[];
  conflicts?: string[];
}

export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "status";
  content: string;
  status: "complete" | "error";
  intent: Intent | null;
  reply_to_id: string | null;
  proposal_id: string | null;
  provider: string | null;
  model: string | null;
  error_code: string | null;
  total_tokens: number;
  duration_ms: number | null;
  context: MessageContext | null;
  created_at: string;
}

export interface MessagePage {
  items: ChatMessage[];
  has_more: boolean;
}

export type ProposalStatus =
  | "draft"
  | "validating"
  | "ready_for_review"
  | "invalid"
  | "applying"
  | "accepted"
  | "rejected"
  | "expired"
  | "stale";

export interface ProposalChange {
  op: string;
  workout_id: string;
  before: Workout | null;
  after: Workout | null;
}

export interface Proposal {
  id: string;
  status: ProposalStatus;
  conversation_id: string | null;
  source_message_id: string | null;
  plan_id: string;
  base_version: number;
  schema_version: number;
  summary: string;
  operations: Record<string, unknown>[];
  assumptions: string[];
  conflicts: string[];
  validation: {
    valid?: boolean;
    errors?: Issue[];
    warnings?: Issue[];
    changes?: ProposalChange[];
    current_version?: number;
  } | null;
  last_error: string | null;
  created_at: string;
  expires_at: string;
  approved_at: string | null;
  decided_at: string | null;
  applied_version: number | null;
  can_regenerate: boolean;
}

export interface SendResult {
  user_message: ChatMessage;
  assistant_message: ChatMessage;
  proposal: Proposal | null;
  context: ContextSummary | null;
}

export type Felt = "easier" | "as_expected" | "harder";

export interface FeedbackInput {
  activity_id: string;
  workout_id?: string | null;
  perceived_exertion: number;
  felt: Felt;
  difficulty?: number | null;
  comment?: string | null;
}

export interface Feedback {
  id: string;
  activity_id: string;
  workout_id: string | null;
  activity_date: string | null;
  perceived_exertion: number;
  felt: Felt;
  difficulty: number | null;
  comment: string | null;
  created_at: string;
  updated_at: string;
}

export const FELT_LABELS: Record<Felt, string> = {
  easier: "Easier than expected",
  as_expected: "As expected",
  harder: "Harder than expected",
};

export const RPE_LABELS: Record<number, string> = {
  1: "Very easy",
  2: "Easy",
  3: "Comfortable",
  4: "Steady",
  5: "Moderate",
  6: "Somewhat hard",
  7: "Hard",
  8: "Very hard",
  9: "Extremely hard",
  10: "Maximal",
};

export const STATUS_LABELS: Record<ProposalStatus, string> = {
  draft: "Waiting for validation",
  validating: "Validating…",
  ready_for_review: "Ready for your review",
  invalid: "Not valid for your plan",
  applying: "Applying…",
  accepted: "Applied",
  rejected: "Rejected",
  expired: "Expired",
  stale: "Out of date",
};

export const OP_LABELS: Record<string, string> = {
  reschedule: "Move",
  update: "Change",
  replace: "Replace",
  add: "Add",
  remove: "Remove",
};

/** A new id for idempotent sending (crypto.randomUUID where available). */
export function newClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}
