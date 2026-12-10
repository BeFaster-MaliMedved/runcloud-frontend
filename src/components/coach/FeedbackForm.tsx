import { type FormEvent, useState } from "react";

import type { CoachApi } from "../../api/coach";
import { type Feedback, type Felt, FELT_LABELS, RPE_LABELS } from "../../domain/coach";
import { Button } from "../Button";
import { coachErrorText } from "./errors";

/** Post-run feedback for one activity: perceived exertion (1-10), how it felt, comments. */
export function FeedbackForm({
  api,
  activityId,
  existing,
  onSaved,
}: {
  api: CoachApi;
  activityId: string;
  existing: Feedback | null;
  onSaved: (feedback: Feedback) => void;
}) {
  const [rpe, setRpe] = useState(existing?.perceived_exertion ?? 5);
  const [felt, setFelt] = useState<Felt>(existing?.felt ?? "as_expected");
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const [current, setCurrent] = useState(existing);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const values = { perceived_exertion: rpe, felt, comment: comment.trim() || null };
      const result = current
        ? await api.updateFeedback(current.id, values)
        : await api.createFeedback({ activity_id: activityId, ...values });
      setCurrent(result);
      onSaved(result);
      setSaved(true);
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(event) => void onSubmit(event)} aria-label="Workout feedback" className="space-y-4">
      <div>
        <label htmlFor="rpe" className="block text-sm font-medium text-slate-800">
          Perceived exertion (1–10)
        </label>
        <select
          id="rpe"
          value={rpe}
          onChange={(event) => {
            setRpe(Number(event.target.value));
          }}
          className="mt-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
            <option key={value} value={value}>
              {value} – {RPE_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-slate-800">Compared with the plan, it felt</legend>
        <div className="mt-1 flex flex-wrap gap-3 text-sm">
          {(Object.keys(FELT_LABELS) as Felt[]).map((value) => (
            <label key={value} className="flex items-center gap-1.5">
              <input
                type="radio"
                name="felt"
                value={value}
                checked={felt === value}
                onChange={() => {
                  setFelt(value);
                }}
              />
              {FELT_LABELS[value]}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="feedback-comment" className="block text-sm font-medium text-slate-800">
          Comments (optional)
        </label>
        <textarea
          id="feedback-comment"
          rows={2}
          maxLength={1000}
          value={comment}
          onChange={(event) => {
            setComment(event.target.value);
          }}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
      {coachErrorText(error) && (
        <p role="alert" className="text-sm text-red-700">
          {coachErrorText(error)}
        </p>
      )}
      {saved && (
        <p role="status" className="text-sm text-pine-800">
          Saved. The AI Coach takes it into account; your plan is not changed automatically.
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {current ? "Update feedback" : "Save feedback"}
      </Button>
    </form>
  );
}
