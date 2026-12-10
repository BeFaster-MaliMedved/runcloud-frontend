import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { Button } from "../components/Button";
import { ErrorMessage, LoadingState, SuccessMessage } from "../components/Feedback";
import { isConflict, localToday } from "../components/training/helpers";
import { ConfirmBox, IssueList, TypeBadge } from "../components/training/TrainingBits";
import { formatDistance, formatDuration, formatPace } from "../domain/activities";
import {
  type CommandResult,
  formatDay,
  formatKm,
  formatPaceRange,
  formatPaceValue,
  INTENSITY_FOR,
  parsePace,
  type PlanWorkout,
  type WorkoutChanges,
  type WorkoutType,
  WORKOUT_TYPES,
} from "../domain/training";
import { useAsync } from "../hooks/useAsync";
import { useTrainingApi } from "../hooks/useTrainingApi";

interface FormValues {
  date: string;
  type: WorkoutType;
  title: string;
  distanceKm: string;
  paceFast: string;
  paceSlow: string;
}

function initialValues(workout: PlanWorkout): FormValues {
  return {
    date: workout.date,
    type: workout.type,
    title: workout.title,
    distanceKm: workout.distance_m === null ? "" : String(workout.distance_m / 1000),
    paceFast: workout.pace ? formatPaceValue(workout.pace.min_s_per_km) : "",
    paceSlow: workout.pace ? formatPaceValue(workout.pace.max_s_per_km) : "",
  };
}

/** Only the fields the user changed are sent; returns an error text for invalid input. */
function changesFrom(workout: PlanWorkout, values: FormValues): WorkoutChanges | string {
  const changes: WorkoutChanges = {};
  if (values.date !== workout.date) changes.date = values.date;
  if (values.type !== workout.type) {
    changes.type = values.type;
    changes.intensity = INTENSITY_FOR[values.type];
  }
  if (values.title.trim() !== workout.title) changes.title = values.title.trim();
  const original = initialValues(workout);
  if (values.distanceKm !== original.distanceKm) {
    const km = Number(values.distanceKm);
    if (values.distanceKm !== "" && !(km > 0 && km <= 100)) {
      return "Distance must be between 0 and 100 km.";
    }
    changes.distance_m = values.distanceKm === "" ? null : Math.round(km * 1000);
  }
  if (values.paceFast !== original.paceFast || values.paceSlow !== original.paceSlow) {
    if (values.paceFast === "" && values.paceSlow === "") {
      changes.pace = null;
    } else {
      const fast = parsePace(values.paceFast);
      const slow = parsePace(values.paceSlow);
      if (fast === null || slow === null) {
        return "Enter both paces as min:ss per km, e.g. 5:30.";
      }
      changes.pace = { min_s_per_km: fast, max_s_per_km: slow };
    }
  }
  return changes;
}

export function WorkoutPage() {
  const { planId = "", workoutId = "" } = useParams();
  const api = useTrainingApi();
  const navigate = useNavigate();
  const state = useAsync(async () => {
    const [plan, workout] = await Promise.all([api.plan(planId), api.workout(planId, workoutId)]);
    return { plan, workout };
  }, [api, planId, workoutId]);
  const [values, setValues] = useState<FormValues | null>(null);
  const [preview, setPreview] = useState<CommandResult | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  if (state.loading && !state.data) {
    return <LoadingState />;
  }
  if (!state.data) {
    return <ErrorMessage error={state.error} onRetry={state.reload} />;
  }
  const { plan, workout } = state.data;
  const form = values ?? initialValues(workout);
  const set = (field: keyof FormValues) => (value: string) => {
    setValues({ ...form, [field]: value });
    setPreview(null);
  };

  const handle = (caught: unknown) => {
    if (isConflict(caught, "version_conflict")) {
      setError(new Error("The plan was changed in the meantime (another tab or a synced run). It has been reloaded: please check and try again."));
      setPreview(null);
      state.reload();
    } else {
      setError(caught);
    }
  };

  const run = async (action: () => Promise<CommandResult>, message: string) => {
    setError(null);
    setDone(null);
    try {
      await action();
      setValues(null);
      setPreview(null);
      setDone(message);
      state.reload();
    } catch (caught) {
      handle(caught);
    }
  };

  const review = async (event: FormEvent) => {
    event.preventDefault();
    const changes = changesFrom(workout, form);
    if (typeof changes === "string") {
      setError(new Error(changes));
      return;
    }
    if (Object.keys(changes).length === 0) {
      setError(new Error("Nothing has changed."));
      return;
    }
    setError(null);
    try {
      setPreview(await api.editWorkout(planId, workoutId, plan.version, changes, true));
    } catch (caught) {
      handle(caught);
    }
  };

  const save = () => {
    const changes = changesFrom(workout, form);
    if (typeof changes !== "string") {
      void run(() => api.editWorkout(planId, workoutId, plan.version, changes), "Workout updated.");
    }
  };

  const remove = async () => {
    try {
      await api.removeWorkout(planId, workoutId, plan.version);
      void navigate("/plan");
    } catch (caught) {
      setConfirmRemove(false);
      handle(caught);
    }
  };

  const canComplete = workout.status === "planned" && workout.date <= localToday() && plan.status === "active";

  return (
    <div className="space-y-6">
      <Link to="/plan" className="text-sm font-medium text-pine-800 underline">
        ← Training plan
      </Link>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <TypeBadge type={workout.type} />
          <span className="text-sm text-slate-500">
            {formatDay(workout.date)} · week {workout.week_number}
          </span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">{workout.title}</h1>
        <p className="text-slate-700">{workout.description}</p>
        <p className="text-sm text-slate-600">
          {formatKm(workout.distance_m)} · {formatPaceRange(workout.pace)}
          {workout.duration_s !== null && <> · {formatDuration(workout.duration_s)}</>}
        </p>
      </div>

      {workout.segments.length > 0 && (
        <ol className="space-y-1 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
          {workout.segments.map((segment) => (
            <li key={segment.order}>
              <span className="font-medium capitalize">{segment.type}</span>
              {segment.repetitions > 1 && <> {segment.repetitions} ×</>}{" "}
              {segment.distance_m !== null ? formatKm(segment.distance_m) : formatDuration(segment.duration_s)}
              {segment.pace && <> at {formatPaceRange(segment.pace)}</>}
              {segment.recovery && <span className="text-slate-500"> ({segment.recovery})</span>}
            </li>
          ))}
        </ol>
      )}

      {workout.status === "completed" && (
        <div className="rounded-2xl border border-mint-300 bg-mint-100/50 p-4 text-sm">
          <p className="font-semibold text-pine-900">
            ✓ Completed {workout.completion?.source === "activity" ? "(matched from your activities)" : "(marked by you)"}
          </p>
          {workout.activity && (
            <p className="mt-1">
              <Link to={`/activities/${workout.activity.activity_id}`} className="text-pine-800 underline">
                Run on {formatDay(workout.activity.local_date)}
              </Link>
              : {formatDistance(workout.activity.distance_m)} · {formatPace(workout.activity.average_pace_s_per_km)}
            </p>
          )}
          {workout.completion?.note && <p className="mt-1 text-slate-700">“{workout.completion.note}”</p>}
        </div>
      )}
      {workout.missed && (
        <p role="status" className="rounded-lg bg-red-50 px-4 py-2 text-sm text-red-800">
          This workout was not completed.
        </p>
      )}

      {done && <SuccessMessage>{done}</SuccessMessage>}
      <ErrorMessage error={error} />

      {canComplete && (
        <Button
          onClick={() => void run(() => api.completeWorkout(planId, workoutId, plan.version, null), "Marked as done.")}
        >
          Mark as done
        </Button>
      )}

      {workout.editable && plan.status === "active" && (
        <form onSubmit={(event) => void review(event)} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">Change this workout</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="font-medium text-slate-900">Date</span>
              <input type="date" value={form.date} onChange={(e) => { set("date")(e.target.value); }}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="text-sm">
              <span className="font-medium text-slate-900">Type</span>
              <select value={form.type} onChange={(e) => { set("type")(e.target.value); }}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2">
                {WORKOUT_TYPES.filter((t) => t.value !== "race").map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </label>
            <label className="text-sm sm:col-span-2">
              <span className="font-medium text-slate-900">Title</span>
              <input value={form.title} maxLength={120} onChange={(e) => { set("title")(e.target.value); }}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <label className="text-sm">
              <span className="font-medium text-slate-900">Distance (km)</span>
              <input inputMode="decimal" value={form.distanceKm} onChange={(e) => { set("distanceKm")(e.target.value); }}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm">
                <span className="font-medium text-slate-900">Pace from</span>
                <input placeholder="5:30" value={form.paceFast} onChange={(e) => { set("paceFast")(e.target.value); }}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
              <label className="text-sm">
                <span className="font-medium text-slate-900">Pace to</span>
                <input placeholder="6:00" value={form.paceSlow} onChange={(e) => { set("paceSlow")(e.target.value); }}
                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
              </label>
            </div>
          </div>

          {preview ? (
            <div className="space-y-3">
              {preview.warnings.length > 0 ? (
                <IssueList issues={preview.warnings} title="Please check before saving" />
              ) : (
                <SuccessMessage>No problems found with this change.</SuccessMessage>
              )}
              <div className="flex gap-2">
                <Button onClick={save}>{preview.warnings.length > 0 ? "Save anyway" : "Save changes"}</Button>
                <Button variant="secondary" onClick={() => { setPreview(null); }}>Keep editing</Button>
              </div>
            </div>
          ) : (
            <Button type="submit">Review changes</Button>
          )}
        </form>
      )}

      {workout.editable && plan.status === "active" && workout.type !== "race" && (
        confirmRemove ? (
          <ConfirmBox confirmLabel="Remove workout" onConfirm={() => void remove()} onCancel={() => { setConfirmRemove(false); }}>
            Remove this workout from your plan? You can bring it back by restoring an earlier version.
          </ConfirmBox>
        ) : (
          <Button variant="danger" onClick={() => { setConfirmRemove(true); }}>Remove workout</Button>
        )
      )}
    </div>
  );
}
