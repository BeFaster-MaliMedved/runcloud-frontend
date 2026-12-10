import { useState } from "react";

import { formatDistance } from "../../domain/activities";
import { formatDay, type Match, type PlanWorkout, workoutTypeLabel } from "../../domain/training";
import { useAsync } from "../../hooks/useAsync";
import { useTrainingApi } from "../../hooks/useTrainingApi";
import { Button } from "../Button";
import { ErrorMessage } from "../Feedback";

const REASONS: Record<string, string> = {
  distance_mismatch: "The distance is quite different from the planned workout.",
  adjacent_day: "It was done on a day next to a planned workout.",
  multiple_candidates: "More than one workout could fit.",
};

/** Runs the matcher was not sure about: the user decides. */
export function MatchSuggestions({ planId, onChange }: { planId: string; onChange: () => void }) {
  const api = useTrainingApi();
  const [error, setError] = useState<unknown>(null);
  const state = useAsync(async () => {
    const matches = (await api.matches("suggested")).filter((m) => m.plan_id === planId);
    const ids = [...new Set(matches.flatMap((m) => m.candidate_workout_ids))];
    const workouts = await Promise.all(ids.map((id) => api.workout(planId, id)));
    return { matches, workouts: new Map(workouts.map((w) => [w.id, w])) };
  }, [api, planId]);

  if (!state.data || state.data.matches.length === 0) {
    return null;
  }
  const decide = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      state.reload();
      onChange();
    } catch (caught) {
      setError(caught);
    }
  };
  const label = (workout: PlanWorkout | undefined) =>
    workout ? `${workoutTypeLabel(workout.type)} on ${formatDay(workout.date)}` : "planned workout";

  return (
    <section aria-label="Runs to review" className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <h2 className="font-semibold text-amber-950">Runs to review</h2>
      <ErrorMessage error={error} />
      {state.data.matches.map((match: Match) => (
        <div key={match.activity_id} className="space-y-2 rounded-lg bg-white p-3 text-sm">
          <p>
            <span className="font-medium">
              Run on {match.activity ? formatDay(match.activity.local_date) : "?"}
            </span>
            {match.activity && <> · {formatDistance(match.activity.distance_m)}</>}
          </p>
          <p className="text-slate-600">{REASONS[match.reason] ?? match.reason}</p>
          <div className="flex flex-wrap gap-2">
            {match.candidate_workout_ids.map((workoutId) => (
              <Button
                key={workoutId}
                variant="secondary"
                onClick={() => void decide(() => api.confirmMatch(match.activity_id, workoutId))}
              >
                Count as {label(state.data?.workouts.get(workoutId))}
              </Button>
            ))}
            <Button variant="ghost" onClick={() => void decide(() => api.rejectMatch(match.activity_id))}>
              Not a planned workout
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}
