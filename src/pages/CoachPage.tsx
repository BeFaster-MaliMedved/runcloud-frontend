import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import type { CoachApi } from "../api/coach";
import { Button } from "../components/Button";
import { ErrorMessage, LoadingState } from "../components/Feedback";
import { ContextChips } from "../components/coach/ContextChips";
import { coachErrorText } from "../components/coach/errors";
import { ProposalCard } from "../components/coach/ProposalCard";
import { browserTimeZone } from "../components/training/helpers";
import { type ChatMessage, type ContextSummary, newClientId, type Proposal } from "../domain/coach";
import { useAsync } from "../hooks/useAsync";
import { useCoachApi } from "../hooks/useCoachApi";

const SUGGESTIONS = [
  "What is my training plan for this week?",
  "How many weeks remain until my race?",
  "Was my last run faster than planned?",
  "I can't run tomorrow.",
];

interface Failure {
  text: string;
  content: string;
  clientId: string;
}

function MessageBubble({
  message,
  planId,
  proposal,
  api,
  onProposal,
  onRegenerate,
}: {
  message: ChatMessage;
  planId: string | null;
  proposal: Proposal | undefined;
  api: CoachApi;
  onProposal: (proposal: Proposal) => void;
  onRegenerate: (proposal: Proposal) => void;
}) {
  const mine = message.role === "user";
  const refs = message.context?.workout_refs ?? [];
  const summary = message.context?.summary;
  return (
    <li className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
          mine
            ? "bg-pine-800 text-white"
            : message.status === "error"
              ? "border border-red-200 bg-red-50 text-red-900"
              : "border border-slate-200 bg-white text-slate-900"
        }`}
      >
        <p className="sr-only">{mine ? "You said:" : "Coach:"}</p>
        <p className="whitespace-pre-line">{message.content}</p>
        {!mine && refs.length > 0 && planId && (
          <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
            {refs.map((ref) => (
              <Link
                key={ref.id}
                to={`/plan/${planId}/workouts/${ref.id}`}
                className="rounded border border-slate-200 px-1.5 py-0.5 text-pine-800 underline"
              >
                {ref.label}
              </Link>
            ))}
          </div>
        )}
        {!mine && summary && <ContextChips summary={summary} />}
        {proposal && (
          <ProposalCard
            proposal={proposal}
            api={api}
            onChange={onProposal}
            onRegenerate={() => {
              onRegenerate(proposal);
            }}
          />
        )}
      </div>
    </li>
  );
}

/** One conversation (or a new one); remounted per conversation, so its state starts fresh. */
function ChatPanel({
  api,
  conversationId,
  onActivity,
}: {
  api: CoachApi;
  conversationId: string | undefined;
  onActivity: () => void;
}) {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [loading, setLoading] = useState(conversationId !== undefined);
  const [proposals, setProposals] = useState<Record<string, Proposal>>({});
  const [text, setText] = useState("");
  const [sending, setSending] = useState<string | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [context, setContext] = useState<ContextSummary | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const created = useRef<string | undefined>(undefined);

  const rememberProposal = useCallback((proposal: Proposal) => {
    setProposals((current) => ({ ...current, [proposal.id]: proposal }));
  }, []);

  const loadProposals = useCallback(
    (items: ChatMessage[]) => {
      for (const message of items) {
        if (message.proposal_id) {
          api.proposal(message.proposal_id).then(rememberProposal, () => undefined);
        }
      }
    },
    [api, rememberProposal],
  );

  useEffect(() => {
    if (!conversationId) return;
    let cancelled = false;
    api.messages(conversationId).then(
      (page) => {
        if (cancelled) return;
        setMessages(page.items);
        setHasMore(page.has_more);
        setLoadError(null);
        setLoading(false);
        loadProposals(page.items);
        const last = [...page.items].reverse().find((m) => m.context?.summary);
        setContext(last?.context?.summary ?? null);
      },
      (caught: unknown) => {
        if (cancelled) return;
        setLoadError(caught);
        setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [api, conversationId, loadProposals]);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages, sending]);

  const send = async (content: string, clientId: string = newClientId()) => {
    const trimmed = content.trim();
    if (!trimmed || sending) return;
    setFailure(null);
    setSending(trimmed);
    // A conversation created for a first message that then failed is reused by the retry.
    let target = conversationId ?? created.current;
    try {
      if (!target) {
        target = (await api.createConversation()).id;
        created.current = target;
      }
      const result = await api.send(target, trimmed, clientId, browserTimeZone());
      if (!conversationId) {
        // A new conversation: open it (the page loads its history and proposal from the server).
        onActivity();
        await navigate(`/coach/${target}`);
        return;
      }
      setMessages((current) => [
        ...current.filter((m) => m.id !== result.user_message.id && m.id !== result.assistant_message.id),
        result.user_message,
        result.assistant_message,
      ]);
      if (result.proposal) rememberProposal(result.proposal);
      if (result.context) setContext(result.context);
      setText("");
      onActivity();
    } catch (caught) {
      setFailure({ text: coachErrorText(caught) ?? "Something went wrong.", content: trimmed, clientId });
      if (target) {
        // The server keeps the message and an error note; show what it has.
        api.messages(target).then((page) => {
          setMessages(page.items);
        }, () => undefined);
      }
    } finally {
      setSending(null);
    }
  };

  const loadEarlier = async () => {
    const first = messages[0];
    if (!conversationId || !first) return;
    const page = await api.messages(conversationId, first.id);
    setMessages((current) => [...page.items, ...current]);
    setHasMore(page.has_more);
    loadProposals(page.items);
  };

  const regenerate = (proposal: Proposal) => {
    const source = messages.find((m) => m.id === proposal.source_message_id);
    const request = source?.content ?? proposal.summary;
    void send(`Please make a new proposal based on my current plan: ${request}`);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(text);
  };

  const planId = context?.plan_id ?? null;
  return (
      <section aria-label="Chat" className="flex min-h-[60vh] flex-col rounded-2xl border border-slate-200 bg-slate-50">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">AI Coach</h1>
            <p className="text-xs text-slate-500">
              Answers use your plan, recent runs and feedback. Plan changes are only proposals: nothing changes
              until you accept.
            </p>
          </div>
          {conversationId && (
            <Button
              variant="ghost"
              onClick={() =>
                void (async () => {
                  if (!window.confirm("Delete this conversation and its messages?")) return;
                  await api.deleteConversation(conversationId);
                  onActivity();
                  await navigate("/coach");
                })()
              }
            >
              Delete
            </Button>
          )}
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {loading && <LoadingState label="Loading messages…" />}
          <ErrorMessage error={loadError} />
          {hasMore && (
            <Button variant="ghost" onClick={() => void loadEarlier()}>
              Load earlier messages
            </Button>
          )}
          {!conversationId && messages.length === 0 && !sending && (
            <div className="space-y-3 text-sm text-slate-600">
              <p>Ask about your plan, a workout or your race, tell the coach how a run felt, or ask for a change.</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="rounded-full border border-slate-300 bg-white px-3 py-1 text-slate-700 hover:bg-slate-100"
                    onClick={() => void send(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
          <ul className="space-y-3" aria-live="polite">
            {messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                planId={message.context?.summary?.plan_id ?? planId}
                proposal={message.proposal_id ? proposals[message.proposal_id] : undefined}
                api={api}
                onProposal={rememberProposal}
                onRegenerate={regenerate}
              />
            ))}
            {sending && (
              <>
                <li className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl bg-pine-800/80 px-4 py-2.5 text-sm text-white">{sending}</div>
                </li>
                <li role="status" className="text-sm text-slate-500">
                  The coach is thinking…
                </li>
              </>
            )}
          </ul>
          {failure && (
            <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              <span>{failure.text}</span>
              <Button variant="secondary" onClick={() => void send(failure.content, failure.clientId)}>
                Retry
              </Button>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={onSubmit} className="flex gap-2 border-t border-slate-200 p-3">
          <label htmlFor="coach-message" className="sr-only">
            Message to the coach
          </label>
          <textarea
            id="coach-message"
            rows={2}
            maxLength={2000}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send(text);
              }
            }}
            placeholder="Ask your coach…"
            className="flex-1 resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <Button type="submit" disabled={!text.trim() || sending !== null}>
            {sending ? "Sending…" : "Send"}
          </Button>
        </form>
      </section>
  );
}

export function CoachPage() {
  const { conversationId } = useParams();
  const api = useCoachApi();
  const navigate = useNavigate();
  const conversations = useAsync(() => api.conversations(), [api]);
  const list = conversations.data?.items ?? [];
  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
      <aside aria-label="Conversations" className="space-y-3">
        <Button
          className="w-full"
          onClick={() => {
            void navigate("/coach");
          }}
        >
          New conversation
        </Button>
        {conversations.loading && <LoadingState />}
        <ErrorMessage error={conversations.error} onRetry={conversations.reload} />
        <ul className="space-y-1">
          {list.map((conversation) => (
            <li key={conversation.id}>
              <Link
                to={`/coach/${conversation.id}`}
                aria-current={conversation.id === conversationId ? "page" : undefined}
                className={`block truncate rounded-lg px-3 py-2 text-sm ${
                  conversation.id === conversationId
                    ? "bg-pine-800 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                {conversation.title}
              </Link>
            </li>
          ))}
        </ul>
        {!conversations.loading && list.length === 0 && (
          <p className="text-sm text-slate-500">No conversations yet.</p>
        )}
      </aside>
      <ChatPanel
        key={conversationId ?? "new"}
        api={api}
        conversationId={conversationId}
        onActivity={conversations.reload}
      />
    </div>
  );
}
