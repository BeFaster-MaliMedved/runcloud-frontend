import { useState } from "react";
import { Link, useParams } from "react-router";

import { Button } from "../components/Button";
import { ErrorMessage, LoadingState, SuccessMessage } from "../components/Feedback";
import { isConflict } from "../components/training/helpers";
import { ConfirmBox } from "../components/training/TrainingBits";
import { formatDateTime } from "../domain/activities";
import { EVENT_LABELS, formatDay, formatKm, type ScheduleDiff, type Workout, workoutTypeLabel } from "../domain/training";
import { useAsync } from "../hooks/useAsync";
import { useTrainingApi } from "../hooks/useTrainingApi";

function describe(workout: Workout): string {
  return `${workoutTypeLabel(workout.type)} on ${formatDay(workout.date)} (${formatKm(workout.distance_m)})`;
}

function DiffView({ diff }: { diff: ScheduleDiff }) {
  if (diff.added.length + diff.removed.length + diff.changed.length === 0) {
    return <p className="text-sm text-slate-600">The schedules are the same.</p>;
  }
  return (
    <ul className="space-y-1 text-sm">
      {diff.added.map((w) => <li key={`a-${w.id}`} className="text-pine-800">+ Added: {describe(w)}</li>)}
      {diff.removed.map((w) => <li key={`r-${w.id}`} className="text-red-700">− Removed: {describe(w)}</li>)}
      {diff.changed.map((c) => (
        <li key={`c-${c.workout_id}`} className="text-amber-900">
          ~ Changed: {describe(c.after)} — {c.fields.join(", ").replace(/_/g, " ")}
          {c.before.date !== c.after.date && <> (was {formatDay(c.before.date)})</>}
        </li>
      ))}
    </ul>
  );
}

/** Version history (from the event store), comparison and restore. */
export function PlanHistoryPage() {
  const { planId = "" } = useParams();
  const api = useTrainingApi();
  const state = useAsync(async () => {
    const [plan, versions] = await Promise.all([api.plan(planId), api.versions(planId)]);
    return { plan, versions };
  }, [api, planId]);
  const [compareFrom, setCompareFrom] = useState<number | null>(null);
  const [restoreVersion, setRestoreVersion] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const current = state.data?.plan.version ?? 0;
  const from = compareFrom ?? Math.max(1, current - 1);
  const comparison = useAsync(
    () => (current > 0 ? api.compare(planId, from, current) : Promise.resolve(null)),
    [api, planId, from, current],
  );

  if (state.loading && !state.data) {
    return <LoadingState />;
  }
  if (!state.data) {
    return <ErrorMessage error={state.error} onRetry={state.reload} />;
  }
  const { plan, versions } = state.data;

  const restore = async (version: number) => {
    setError(null);
    setMessage(null);
    try {
      const result = await api.restore(planId, version, plan.version);
      setMessage(`Restored version ${String(version)} as version ${String(result.version)}.`);
      setRestoreVersion(null);
      state.reload();
    } catch (caught) {
      setRestoreVersion(null);
      if (isConflict(caught, "version_conflict")) {
        state.reload();
      }
      setError(caught);
    }
  };

  return (
    <div className="space-y-6">
      <Link to="/plan" className="text-sm font-medium text-pine-800 underline">← Training plan</Link>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Plan history</h1>
        <p className="mt-2 text-sm text-slate-600">
          Every change is kept. Restoring an earlier version creates a new version; completed and past
          workouts are never changed.
        </p>
      </div>
      {message && <SuccessMessage>{message}</SuccessMessage>}
      <ErrorMessage error={error} />

      <section aria-label="Compare versions" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <label className="text-sm">
          <span className="mr-2 font-medium text-slate-900">Compare version</span>
          <select
            value={from}
            onChange={(e) => { setCompareFrom(Number(e.target.value)); }}
            className="rounded-lg border border-slate-300 px-2 py-1"
          >
            {versions.map((v) => <option key={v.version} value={v.version}>{v.version}</option>)}
          </select>
          <span className="ml-2 text-slate-600">with the current version {current}</span>
        </label>
        {comparison.data && !comparison.loading && <DiffView diff={comparison.data.diff} />}
        <ErrorMessage error={comparison.error} />
      </section>

      <ol className="space-y-2">
        {versions.map((v) => (
          <li key={v.version} className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p>
                <span className="font-semibold text-slate-900">Version {v.version}</span>
                <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs">{EVENT_LABELS[v.event_type] ?? v.event_type}</span>
                <span className="ml-2 text-slate-500">{formatDateTime(v.occurred_at)}</span>
              </p>
              {v.version < current && plan.status === "active" && v.version >= 2 && (
                <Button variant="secondary" onClick={() => { setRestoreVersion(v.version); }}>
                  Restore this version
                </Button>
              )}
            </div>
            <p className="mt-1 text-slate-700">{v.description}</p>
            {restoreVersion === v.version && (
              <div className="mt-3">
                <ConfirmBox
                  confirmLabel={`Restore version ${String(v.version)}`}
                  onConfirm={() => void restore(v.version)}
                  onCancel={() => { setRestoreVersion(null); }}
                >
                  The future workouts of version {v.version} replace your current future schedule, as a new
                  version {current + 1}. Completed and past workouts stay as they are.
                </ConfirmBox>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
