import { type FormEvent, type ReactNode, useState } from "react";

import {
  type DistanceUnit,
  type ExperienceLevel,
  type Preferences,
  validatePreferences,
  type Weekday,
  WEEKDAYS,
} from "../domain/users";
import { Button } from "./Button";
import { ErrorMessage } from "./Feedback";

const LEVELS: { value: ExperienceLevel; label: string; hint: string }[] = [
  { value: "beginner", label: "Beginner", hint: "New to running or returning after a break" },
  { value: "intermediate", label: "Intermediate", hint: "Running regularly for months" },
  { value: "advanced", label: "Advanced", hint: "Years of structured training" },
];

interface Props {
  initial: Preferences;
  submitLabel: string;
  onSubmit: (prefs: Preferences) => Promise<void>;
  /** Extra controls rendered next to the submit button (e.g. "Skip for now"). */
  secondaryAction?: ReactNode;
  /** Extra fields rendered above the preferences (e.g. display name). */
  children?: ReactNode;
}

export function PreferencesForm({ initial, submitLabel, onSubmit, secondaryAction, children }: Props) {
  const [prefs, setPrefs] = useState<Preferences>(initial);
  const [problems, setProblems] = useState<string[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const update = (patch: Partial<Preferences>) => {
    setPrefs((current) => ({ ...current, ...patch }));
  };

  const toggleDay = (day: Weekday) => {
    const days = prefs.training_days.includes(day)
      ? prefs.training_days.filter((value) => value !== day)
      : [...prefs.training_days, day].sort((a, b) => a - b);
    update({
      training_days: days,
      long_run_day: prefs.long_run_day !== null && days.includes(prefs.long_run_day) ? prefs.long_run_day : null,
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validatePreferences(prefs);
    setProblems(found);
    setError(null);
    if (found.length > 0) {
      return;
    }
    setSaving(true);
    try {
      await onSubmit(prefs);
    } catch (caught) {
      setError(caught);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-6" noValidate>
      {children}

      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">Running experience</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {LEVELS.map((level) => (
            <label
              key={level.value}
              className={`cursor-pointer rounded-lg border p-3 text-sm ${
                prefs.experience_level === level.value ? "border-pine-800 bg-pine-800/5" : "border-slate-200"
              }`}
            >
              <input
                type="radio"
                name="experience_level"
                value={level.value}
                checked={prefs.experience_level === level.value}
                onChange={() => {
                  update({ experience_level: level.value });
                }}
                className="sr-only"
              />
              <span className="font-medium text-slate-900">{level.label}</span>
              <span className="block text-xs text-slate-500">{level.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">Days you can train</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {WEEKDAYS.map((day) => (
            <label
              key={day.value}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-sm ${
                prefs.training_days.includes(day.value)
                  ? "border-pine-800 bg-pine-800 text-white"
                  : "border-slate-200 text-slate-700"
              }`}
            >
              <input
                type="checkbox"
                aria-label={day.long}
                checked={prefs.training_days.includes(day.value)}
                onChange={() => {
                  toggleDay(day.value);
                }}
                className="sr-only"
              />
              {day.short}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="text-sm">
          <span className="font-semibold text-slate-900">Long-run day</span>
          <select
            value={prefs.long_run_day ?? ""}
            onChange={(event) => {
              update({ long_run_day: event.target.value ? (Number(event.target.value) as Weekday) : null });
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="">No preference</option>
            {WEEKDAYS.filter((day) => prefs.training_days.includes(day.value)).map((day) => (
              <option key={day.value} value={day.value}>
                {day.long}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm">
          <span className="font-semibold text-slate-900">Runs per week</span>
          <select
            value={prefs.weekly_run_count ?? ""}
            onChange={(event) => {
              update({ weekly_run_count: event.target.value ? Number(event.target.value) : null });
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="">No preference</option>
            {[1, 2, 3, 4, 5, 6, 7].map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm">
          <span className="font-semibold text-slate-900">Distance unit</span>
          <select
            value={prefs.distance_unit}
            onChange={(event) => {
              update({ distance_unit: event.target.value as DistanceUnit });
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="km">Kilometres</option>
            <option value="mi">Miles</option>
          </select>
        </label>
      </div>

      {problems.length > 0 && (
        <ul role="alert" className="list-inside list-disc text-sm text-red-700">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}
      <ErrorMessage error={error} />

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </Button>
        {secondaryAction}
      </div>
    </form>
  );
}
