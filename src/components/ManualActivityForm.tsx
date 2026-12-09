import { type FormEvent, useState } from "react";

import {
  formatPace,
  type ManualDraft,
  paceFor,
  parseDuration,
  validateManualActivity,
} from "../domain/activities";
import { Button } from "./Button";
import { ErrorMessage } from "./Feedback";

const inputClass =
  "mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2";

export function ManualActivityForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: ManualDraft;
  submitLabel: string;
  onSubmit: (draft: ManualDraft) => Promise<void>;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const set =
    (field: keyof ManualDraft) => (event: { target: { value: string } }) => {
      setDraft({ ...draft, [field]: event.target.value });
    };

  const duration = parseDuration(draft.duration);
  const pace = duration
    ? paceFor(Number(draft.distance_km) * 1000, duration)
    : null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validateManualActivity(draft);
    if (problem) {
      setError(new Error(problem));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit(draft);
    } catch (caught) {
      setError(caught);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="font-medium text-slate-900">Date</span>
          <input
            type="date"
            value={draft.local_date}
            onChange={set("local_date")}
            className={inputClass}
          />
        </label>
        <label className="text-sm">
          <span className="font-medium text-slate-900">Start time</span>
          <input
            type="time"
            value={draft.start_time}
            onChange={set("start_time")}
            className={inputClass}
          />
        </label>
        <label className="text-sm">
          <span className="font-medium text-slate-900">Distance (km)</span>
          <input
            inputMode="decimal"
            value={draft.distance_km}
            onChange={set("distance_km")}
            placeholder="10.0"
            className={inputClass}
          />
        </label>
        <label className="text-sm">
          <span className="font-medium text-slate-900">Duration</span>
          <input
            value={draft.duration}
            onChange={set("duration")}
            placeholder="h:mm:ss or mm:ss"
            className={inputClass}
          />
        </label>
        <label className="text-sm">
          <span className="font-medium text-slate-900">Name (optional)</span>
          <input
            value={draft.name}
            maxLength={200}
            onChange={set("name")}
            className={inputClass}
          />
        </label>
        <label className="text-sm">
          <span className="font-medium text-slate-900">
            Average heart rate (optional)
          </span>
          <input
            inputMode="numeric"
            value={draft.average_heart_rate}
            onChange={set("average_heart_rate")}
            placeholder="bpm"
            className={inputClass}
          />
        </label>
      </div>
      <p className="text-sm text-slate-700" aria-live="polite">
        Average pace: <strong>{formatPace(pace)}</strong>
      </p>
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
