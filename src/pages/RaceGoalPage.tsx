import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";

import { Button } from "../components/Button";
import { ErrorMessage, LoadingState } from "../components/Feedback";
import { localToday, orNull } from "../components/training/helpers";
import { formatDuration } from "../domain/activities";
import { formatPaceValue, parseTime, RACE_DISTANCES, type RaceDistance, type RaceGoal, type RaceInput } from "../domain/training";
import { type ExperienceLevel, WEEKDAYS } from "../domain/users";
import { useAsync } from "../hooks/useAsync";
import { useTrainingApi } from "../hooks/useTrainingApi";
import { useUsersApi } from "../hooks/useUsersApi";

interface Values {
  name: string;
  distance: RaceDistance;
  customKm: string;
  raceDate: string;
  targetTime: string;
  experience: ExperienceLevel | "";
}

function valuesOf(race: RaceGoal | null): Values {
  return {
    name: race?.name ?? "",
    distance: race?.distance ?? "10k",
    customKm: race?.distance === "custom" ? String(race.distance_m / 1000) : "",
    raceDate: race?.race_date ?? "",
    targetTime: race ? formatDuration(race.target_time_s) : "",
    experience: race?.experience_override ?? "",
  };
}

function toInput(values: Values): RaceInput | string {
  const target = parseTime(values.targetTime);
  if (!values.raceDate || values.raceDate <= localToday()) {
    return "The race date must be in the future.";
  }
  if (target === null || target <= 0) {
    return "Enter the target time as h:mm:ss or mm:ss, e.g. 49:30.";
  }
  const custom = Number(values.customKm);
  if (values.distance === "custom" && !(custom >= 1 && custom <= 250)) {
    return "Enter a race distance between 1 and 250 km.";
  }
  return {
    name: values.name.trim() || null,
    distance: values.distance,
    custom_distance_m: values.distance === "custom" ? Math.round(custom * 1000) : null,
    race_date: values.raceDate,
    target_time_s: target,
    experience_override: values.experience || null,
  };
}

/** Race goal setup. Training days etc. come from the User Service preferences (not duplicated). */
export function RaceGoalPage() {
  const api = useTrainingApi();
  const users = useUsersApi();
  const navigate = useNavigate();
  const state = useAsync(async () => {
    const [race, preferences] = await Promise.all([orNull(api.activeRace()), users.getPreferences()]);
    return { race, preferences };
  }, [api, users]);
  const [values, setValues] = useState<Values | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  if (state.loading && !state.data) {
    return <LoadingState />;
  }
  if (!state.data) {
    return <ErrorMessage error={state.error} onRetry={state.reload} />;
  }
  const { race, preferences } = state.data;
  const form = values ?? valuesOf(race);
  const set = (field: keyof Values) => (value: string) => { setValues({ ...form, [field]: value }); };
  const input = toInput(form);
  const distanceM = form.distance === "custom" ? Number(form.customKm) * 1000 : RACE_DISTANCES.find((d) => d.value === form.distance)?.metres ?? 0;
  const pace = typeof input !== "string" && distanceM > 0 ? input.target_time_s / (distanceM / 1000) : null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (typeof input === "string") {
      setError(new Error(input));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await (race ? api.updateRace(race.id, input) : api.createRace(input));
      void navigate("/plan");
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const days = preferences.training_days
    .map((day) => WEEKDAYS.find((w) => w.value === day)?.short)
    .join(", ");

  return (
    <div className="max-w-2xl space-y-6">
      <Link to="/plan" className="text-sm font-medium text-pine-800 underline">← Training plan</Link>
      <h1 className="text-2xl font-bold text-slate-900">{race ? "Change your race goal" : "Your race goal"}</h1>

      <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
        <p>
          Training days: <span className="font-medium">{days || "not set"}</span> · long run:{" "}
          <span className="font-medium">
            {WEEKDAYS.find((w) => w.value === preferences.long_run_day)?.long ?? "not set"}
          </span>{" "}
          · experience: <span className="font-medium">{preferences.experience_level ?? "not set"}</span>
        </p>
        <p className="mt-1">
          These come from your <Link to="/settings" className="font-medium text-pine-800 underline">settings</Link>.
          {preferences.training_days.length === 0 && " Choose your training days there before generating a plan."}
        </p>
      </div>

      {race && (
        <p className="text-sm text-amber-900">
          Changing the goal makes drafts generated before out of date. Your active plan stays as it is.
        </p>
      )}

      <form onSubmit={(event) => void submit(event)} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
        <label className="block text-sm">
          <span className="font-medium text-slate-900">Race name (optional)</span>
          <input value={form.name} maxLength={100} onChange={(e) => { set("name")(e.target.value); }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            <span className="font-medium text-slate-900">Distance</span>
            <select value={form.distance} onChange={(e) => { set("distance")(e.target.value); }}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2">
              {RACE_DISTANCES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </label>
          {form.distance === "custom" && (
            <label className="text-sm">
              <span className="font-medium text-slate-900">Distance (km)</span>
              <input inputMode="decimal" value={form.customKm} onChange={(e) => { set("customKm")(e.target.value); }}
                className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
            </label>
          )}
          <label className="text-sm">
            <span className="font-medium text-slate-900">Race date</span>
            <input type="date" value={form.raceDate} onChange={(e) => { set("raceDate")(e.target.value); }}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm">
            <span className="font-medium text-slate-900">Target time</span>
            <input placeholder="49:30" value={form.targetTime} onChange={(e) => { set("targetTime")(e.target.value); }}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="text-sm">
            <span className="font-medium text-slate-900">Experience for this plan</span>
            <select value={form.experience} onChange={(e) => { set("experience")(e.target.value); }}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2">
              <option value="">From settings / my runs</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </label>
        </div>
        {pace !== null && <p className="text-sm text-slate-600">Target pace: {formatPaceValue(pace)} /km</p>}
        <ErrorMessage error={error} />
        <Button type="submit" disabled={busy}>{race ? "Save goal" : "Set goal"}</Button>
      </form>
    </div>
  );
}
