import { useState } from "react";
import { Link } from "react-router";

import type { CoachApi } from "../../api/coach";
import { OP_LABELS, type Proposal, type ProposalChange, STATUS_LABELS } from "../../domain/coach";
import { formatDay, formatKm, formatPaceRange, type Workout, workoutTypeLabel } from "../../domain/training";
import { Button } from "../Button";
import { IssueList } from "../training/TrainingBits";
import { coachErrorText } from "./errors";

function describe(workout: Workout | null): string {
  if (!workout) return "—";
  const size = workout.distance_m === null ? "" : ` · ${formatKm(workout.distance_m)}`;
  const pace = workout.pace ? ` · ${formatPaceRange(workout.pace)}` : "";
  return `${formatDay(workout.date)} · ${workoutTypeLabel(workout.type)}${size}${pace}`;
}

function ChangeRow({ change }: { change: ProposalChange }) {
  const label = change.op
    .split("+")
    .map((op) => OP_LABELS[op] ?? op)
    .join(" + ");
  const title = (change.after ?? change.before)?.title ?? "Workout";
  return (
    <tr className="border-t border-slate-100 align-top">
      <td className="py-2 pr-3 font-medium text-slate-900">
        {label}
        <div className="text-xs font-normal text-slate-500">{title}</div>
      </td>
      <td className="py-2 pr-3 text-slate-600">{describe(change.before)}</td>
      <td className="py-2 text-slate-900">{change.after ? describe(change.after) : <span className="text-red-700">removed</span>}</td>
    </tr>
  );
}

const STATUS_STYLE: Record<string, string> = {
  ready_for_review: "bg-amber-100 text-amber-900",
  accepted: "bg-mint-300/40 text-pine-900",
  rejected: "bg-slate-100 text-slate-700",
  invalid: "bg-red-100 text-red-800",
  stale: "bg-red-100 text-red-800",
  expired: "bg-slate-100 text-slate-700",
};

/** An AI-proposed plan change: preview, explicit accept/reject, and what happened. */
export function ProposalCard({
  proposal,
  api,
  onChange,
  onRegenerate,
}: {
  proposal: Proposal;
  api: CoachApi;
  onChange: (proposal: Proposal) => void;
  onRegenerate?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const changes = proposal.validation?.changes ?? [];
  const errors = proposal.validation?.errors ?? [];
  const warnings = proposal.validation?.warnings ?? [];

  const run = async (action: () => Promise<Proposal>) => {
    setBusy(true);
    setError(null);
    try {
      onChange(await action());
    } catch (caught) {
      setError(caught);
      // The server may have changed the state (stale, invalid, applying): show the truth.
      try {
        onChange(await api.proposal(proposal.id));
      } catch {
        // keep the error shown above
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Proposed plan change"
      className="mt-3 rounded-xl border border-pine-800/20 bg-white p-4 text-sm shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-slate-900">Proposed change to your plan</h3>
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[proposal.status] ?? "bg-slate-100 text-slate-700"}`}>
          {STATUS_LABELS[proposal.status]}
        </span>
      </div>
      <p className="mt-2 text-slate-800">{proposal.summary}</p>
      <p className="mt-1 text-xs text-slate-500">
        Based on plan version {proposal.base_version}
        {proposal.applied_version !== null && ` · now version ${String(proposal.applied_version)}`}
      </p>
      {changes.length > 0 && (
        <table className="mt-3 w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="text-slate-500">
              <th className="pb-1 font-medium">Change</th>
              <th className="pb-1 font-medium">Before</th>
              <th className="pb-1 font-medium">After</th>
            </tr>
          </thead>
          <tbody>
            {changes.map((change) => (
              <ChangeRow key={`${change.workout_id}-${change.op}`} change={change} />
            ))}
          </tbody>
        </table>
      )}
      {proposal.assumptions.length > 0 && (
        <p className="mt-2 text-xs text-slate-600">Assumptions: {proposal.assumptions.join("; ")}</p>
      )}
      {proposal.conflicts.length > 0 && (
        <p className="mt-1 text-xs text-amber-800">Conflicts: {proposal.conflicts.join("; ")}</p>
      )}
      <div className="mt-3 space-y-2">
        <IssueList issues={errors} title="Why it cannot be applied" />
        <IssueList issues={warnings} title="Warnings from the training service" />
        {proposal.last_error && proposal.status !== "accepted" && errors.length === 0 && (
          <p className="text-xs text-slate-600">{proposal.last_error}</p>
        )}
        {coachErrorText(error) && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-800">
            {coachErrorText(error)}
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {proposal.status === "ready_for_review" && (
          <>
            <Button disabled={busy} onClick={() => void run(() => api.accept(proposal.id))}>
              Accept change
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => void run(() => api.reject(proposal.id))}>
              Reject
            </Button>
          </>
        )}
        {proposal.status === "applying" && (
          <Button disabled={busy} onClick={() => void run(() => api.accept(proposal.id))}>
            Retry applying
          </Button>
        )}
        {proposal.status === "draft" && (
          <Button variant="secondary" disabled={busy} onClick={() => void run(() => api.revalidate(proposal.id))}>
            Validate again
          </Button>
        )}
        {proposal.status === "accepted" && (
          <>
            <Link className="font-semibold text-pine-800 underline" to="/plan">
              View the updated plan
            </Link>
            <Link className="font-semibold text-pine-800 underline" to={`/plan/${proposal.plan_id}/history`}>
              Version history (undo)
            </Link>
          </>
        )}
        {proposal.can_regenerate && onRegenerate && (
          <div className="w-full space-y-2">
            {proposal.status === "stale" && (
              <p className="text-xs text-red-800">
                Your plan changed after this proposal was made, so it was not applied.
              </p>
            )}
            <Button variant="secondary" disabled={busy} onClick={onRegenerate}>
              Ask again with my current plan
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
