import type {
  ChatMessage,
  Conversation,
  Feedback,
  FeedbackInput,
  MessagePage,
  Page,
  Proposal,
  SendResult,
} from "../domain/coach";
import { apiRequest, type TokenProvider } from "./client";

const BASE = "/api/coach/v1";
const id = encodeURIComponent;

/** AI Coach Service API, bound to a token provider (normally useAuth().getAccessToken). */
export function coachApi(getToken: TokenProvider) {
  const conversation = (conversationId: string) => `${BASE}/conversations/${id(conversationId)}`;
  const proposal = (proposalId: string) => `${BASE}/proposals/${id(proposalId)}`;
  return {
    conversations: (page = 1, archived = false) =>
      apiRequest<Page<Conversation>>(
        `${BASE}/conversations?page=${String(page)}&page_size=30${archived ? "&archived=true" : ""}`,
        getToken,
      ),
    createConversation: (title?: string) =>
      apiRequest<Conversation>(`${BASE}/conversations`, getToken, { method: "POST", body: { title: title ?? null } }),
    conversation: (conversationId: string) => apiRequest<Conversation>(conversation(conversationId), getToken),
    updateConversation: (conversationId: string, changes: { title?: string; archived?: boolean }) =>
      apiRequest<Conversation>(conversation(conversationId), getToken, { method: "PATCH", body: changes }),
    deleteConversation: (conversationId: string) =>
      apiRequest<null>(conversation(conversationId), getToken, { method: "DELETE" }),
    messages: (conversationId: string, before?: string) =>
      apiRequest<MessagePage>(
        `${conversation(conversationId)}/messages?limit=50${before ? `&before=${id(before)}` : ""}`,
        getToken,
      ),
    send: (conversationId: string, content: string, clientMessageId: string, timeZone: string) =>
      apiRequest<SendResult>(`${conversation(conversationId)}/messages`, getToken, {
        method: "POST",
        body: { content, client_message_id: clientMessageId, time_zone: timeZone },
        // The answer waits for the model (the gateway allows up to 100 s).
        timeoutMs: 100000,
      }),

    proposal: (proposalId: string) => apiRequest<Proposal>(proposal(proposalId), getToken),
    accept: (proposalId: string) =>
      apiRequest<Proposal>(`${proposal(proposalId)}/accept`, getToken, { method: "POST", timeoutMs: 30000 }),
    reject: (proposalId: string) =>
      apiRequest<Proposal>(`${proposal(proposalId)}/reject`, getToken, { method: "POST" }),
    revalidate: (proposalId: string) =>
      apiRequest<Proposal>(`${proposal(proposalId)}/revalidate`, getToken, { method: "POST" }),

    feedbackFor: (activityId: string) =>
      apiRequest<Page<Feedback>>(`${BASE}/feedback?activity_id=${id(activityId)}`, getToken),
    createFeedback: (input: FeedbackInput) =>
      apiRequest<Feedback>(`${BASE}/feedback`, getToken, { method: "POST", body: input }),
    updateFeedback: (feedbackId: string, changes: Partial<FeedbackInput>) =>
      apiRequest<Feedback>(`${BASE}/feedback/${id(feedbackId)}`, getToken, { method: "PATCH", body: changes }),
  };
}

export type CoachApi = ReturnType<typeof coachApi>;
export type { ChatMessage };
