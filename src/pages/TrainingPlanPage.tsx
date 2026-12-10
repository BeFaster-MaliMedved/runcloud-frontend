import { useState } from "react";
import { Link } from "react-router";

import { ErrorMessage, LoadingState } from "../components/Feedback";
import { CalendarView } from "../components/training/CalendarView";
import { GenerationPanel } from "../components/training/GenerationPanel";
import { localToday, orNull } from "../components/training/helpers";
import { MatchSuggestions } from "../components/training/MatchSuggestions";
import { formatDuration } from "../domain/activities";
import { ACTIVE_JOB_STATUSES, formatDay, formatKm, RACE_DISTANCES } from "../domain/training";
import { useAsync } from "../hooks/useAsync";
import { useTrainingApi } from "../hooks/useTrainingApi";

export function TrainingPlanPage() {
  const api = useTrainingApi();
  const [showGenerate, setShowGenerate] = useState(false);
  const state = useAsync(async () => {
    const [race, plan, jobs, drafts] = await Promise.all([
      orNull(api.activeRace()),
      orNull(api.activePlan()),
      api.jobs(),
      api.drafts(),
    ]);
    return { race, plan, jobs, drafts: drafts.filter((d) => d.status === "pending" && !d.stale_reason) };
  }, [api]);

  if (state.loading && !state.data) {
    return <LoadingState />;
  }
  if (state.error !== null) {
    return <ErrorMessage error={state.error} onRetry={state.reload} />;
  }
  if (!state.data) {
    return null;
  }
  const { race, plan, jobs, drafts } = state.data;
  const activeJob = jobs.find((job) => ACTIVE_JOB_STATUSES.includes(job.status)) ?? null;
  const latestJob = activeJob ?? (jobs[0]?.status === "failed" ? jobs[0] : null);

  const draftList = drafts.length > 0 && (
    <div className="space-y-2">
      <h2 className="font-semibold text-slate-900">Drafts waiting for your review</h2>
      <ul className="space-y-1 text-sm">
        {drafts.map((draft) => (
          <li key={draft.id}>
            <Link to={`/plan/drafts/${draft.id}`} className="font-medium text-pine-800 underline">
              Draft from {formatDay(draft.created_at.slice(0, 10))}
            </Link>{" "}
            · {draft.weeks.length} weeks · {formatKm(draft.total_distance_m)}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Training Plan</h1>
          {race && (
            <p className="mt-2 text-sm text-slate-600">
              Goal: <span className="font-medium text-slate-900">{race.name ?? "Race"}</span> ·{" "}
              {RACE_DISTANCES.find((d) => d.value === race.distance)?.label ?? formatKm(race.distance_m)} on{" "}
              {formatDay(race.race_date)} · target {formatDuration(race.target_time_s)}{" "}
              <Link to="/plan/race" className="font-medium text-pine-800 underline">
                Change goal
              </Link>
            </p>
          )}
        </div>
        {plan && (
          <div className="flex gap-3 text-sm">
            <Link to={`/plan/${plan.id}/history`} className="font-medium text-pine-800 underline">
              History (version {plan.version})
            </Link>
            <button type="button" className="font-medium text-pine-800 underline" onClick={() => { setShowGenerate(!showGenerate); }}>
              New plan
            </button>
          </div>
        )}
      </div>

      {!race && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-slate-700">Start with the race you are training for.</p>
          <Link
            to="/plan/race"
            className="mt-4 inline-block rounded-lg bg-ember-500 px-4 py-2 text-sm font-semibold text-white"
          >
            Set your race goal
          </Link>
        </div>
      )}

      {race && !plan && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <p className="text-sm text-slate-600">
            The plan uses your race goal, your training days and long-run day from{" "}
            <Link to="/settings" className="font-medium text-pine-800 underline">Settings</Link>, your{" "}
            <Link to="/availability" className="font-medium text-pine-800 underline">unavailable days</Link>{" "}
            and your recent runs. You will see it as a draft before anything changes.
          </p>
          <GenerationPanel initialJob={latestJob} />
          {draftList}
        </section>
      )}

      {plan && (
        <>
          {showGenerate && (
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
              <p className="text-sm text-slate-600">
                A new plan starts as a draft. Your current plan stays active until you accept the new
                one; it is then archived with its full history.
              </p>
              <GenerationPanel initialJob={latestJob} label="Generate a new plan" />
              {draftList}
            </section>
          )}
          <p className="text-sm text-slate-600">
            {formatDay(plan.start_date)} – {formatDay(plan.end_date)} · {plan.completed_count} of{" "}
            {plan.workout_count} workouts done · {formatKm(plan.planned_distance_m)} planned
          </p>
          <MatchSuggestions planId={plan.id} onChange={state.reload} />
          <CalendarView plan={plan} today={localToday()} />
        </>
      )}
    </div>
  );
}
