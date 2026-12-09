import { type FormEvent, useState } from "react";

import { Button } from "../components/Button";
import { ErrorMessage, LoadingState } from "../components/Feedback";
import { type Unavailability, validateDateRange } from "../domain/users";
import { useAsync } from "../hooks/useAsync";
import { useUsersApi } from "../hooks/useUsersApi";

interface Draft {
  start_date: string;
  end_date: string;
  reason: string;
}

const EMPTY: Draft = { start_date: "", end_date: "", reason: "" };

function PeriodForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: Draft;
  submitLabel: string;
  onSubmit: (draft: Draft) => Promise<void>;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validateDateRange(draft.start_date, draft.end_date);
    if (problem) {
      setError(new Error(problem));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit(draft);
      setDraft(initial);
    } catch (caught) {
      setError(caught);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          <span className="font-medium text-slate-900">From</span>
          <input
            type="date"
            value={draft.start_date}
            onChange={(event) => {
              setDraft({ ...draft, start_date: event.target.value });
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="text-sm">
          <span className="font-medium text-slate-900">To (inclusive)</span>
          <input
            type="date"
            value={draft.end_date}
            min={draft.start_date || undefined}
            onChange={(event) => {
              setDraft({ ...draft, end_date: event.target.value });
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="text-sm">
          <span className="font-medium text-slate-900">Reason (optional)</span>
          <input
            value={draft.reason}
            maxLength={200}
            placeholder="Holiday, injury, work trip…"
            onChange={(event) => {
              setDraft({ ...draft, reason: event.target.value });
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
      </div>
      <ErrorMessage error={error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </Button>
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export function AvailabilityPage() {
  const api = useUsersApi();
  const state = useAsync(() => api.listUnavailability(), [api]);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<unknown>(null);

  const toInput = (draft: Draft) => ({
    start_date: draft.start_date,
    end_date: draft.end_date,
    reason: draft.reason.trim() || null,
  });
  const sorted = (periods: Unavailability[]) =>
    [...periods].sort((a, b) => a.start_date.localeCompare(b.start_date));

  const remove = async (id: string) => {
    setDeleteError(null);
    try {
      await api.deleteUnavailability(id);
      state.setData((state.data ?? []).filter((period) => period.id !== id));
    } catch (caught) {
      setDeleteError(caught);
    }
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Availability</h1>
        <p className="mt-2 text-sm text-slate-600">
          Add periods when you cannot train (holidays, injury, busy weeks). Your future training
          plan will skip these dates.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 font-semibold text-slate-900">Add unavailable period</h2>
        <PeriodForm
          initial={EMPTY}
          submitLabel="Add period"
          onSubmit={async (draft) => {
            const created = await api.addUnavailability(toInput(draft));
            state.setData(sorted([...(state.data ?? []), created]));
          }}
        />
      </section>

      <section>
        <h2 className="mb-3 font-semibold text-slate-900">Planned periods</h2>
        <ErrorMessage error={deleteError} />
        {state.loading && <LoadingState />}
        {state.error !== null && <ErrorMessage error={state.error} onRetry={state.reload} />}
        {state.data?.length === 0 && <p className="text-sm text-slate-600">No unavailable periods.</p>}
        <ul className="space-y-3">
          {state.data?.map((period) => (
            <li key={period.id} className="rounded-xl border border-slate-200 bg-white p-4">
              {editing === period.id ? (
                <PeriodForm
                  initial={{
                    start_date: period.start_date,
                    end_date: period.end_date,
                    reason: period.reason ?? "",
                  }}
                  submitLabel="Save"
                  onCancel={() => {
                    setEditing(null);
                  }}
                  onSubmit={async (draft) => {
                    const updated = await api.updateUnavailability(period.id, toInput(draft));
                    state.setData(
                      sorted((state.data ?? []).map((item) => (item.id === updated.id ? updated : item))),
                    );
                    setEditing(null);
                  }}
                />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm">
                    <p className="font-medium text-slate-900">
                      {period.start_date} → {period.end_date}
                    </p>
                    {period.reason && <p className="text-slate-600">{period.reason}</p>}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setEditing(period.id);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="danger"
                      aria-label={`Delete ${period.start_date} to ${period.end_date}`}
                      onClick={() => void remove(period.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
