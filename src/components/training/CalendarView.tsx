import { useState } from "react";
import { Link } from "react-router";

import {
  addDays,
  addMonths,
  type Calendar,
  firstOfMonth,
  formatDay,
  formatKm,
  formatMonth,
  lastOfMonth,
  mondayOf,
  type Plan,
  type PlanWorkout,
} from "../../domain/training";
import { useAsync } from "../../hooks/useAsync";
import { useTrainingApi } from "../../hooks/useTrainingApi";
import { Button } from "../Button";
import { ErrorMessage, LoadingState } from "../Feedback";
import { TypeBadge } from "./TrainingBits";

type Mode = "week" | "month";
const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function range(mode: Mode, anchor: string): [string, string] {
  if (mode === "week") {
    const monday = mondayOf(anchor);
    return [monday, addDays(monday, 6)];
  }
  // Whole weeks around the month, so the grid has no gaps (at most 42 days).
  return [mondayOf(firstOfMonth(anchor)), addDays(mondayOf(lastOfMonth(anchor)), 6)];
}

function WorkoutTile({ workout, compact }: { workout: PlanWorkout; compact: boolean }) {
  const state = workout.status === "completed" ? "Done" : workout.missed ? "Missed" : null;
  return (
    <Link
      to={`/plan/${workout.plan_id}/workouts/${workout.id}`}
      className={`block rounded-lg border p-2 text-left text-xs hover:shadow ${
        workout.status === "completed"
          ? "border-mint-300 bg-mint-100/60"
          : workout.missed
            ? "border-red-200 bg-red-50/60"
            : "border-slate-200 bg-white"
      }`}
      aria-label={`${workout.title} on ${workout.date}${state ? ` (${state.toLowerCase()})` : ""}`}
    >
      <div className="flex flex-wrap items-center gap-1">
        <TypeBadge type={workout.type} />
        {state && (
          <span className={workout.status === "completed" ? "font-semibold text-pine-800" : "font-semibold text-red-700"}>
            {workout.status === "completed" ? "✓ " : ""}
            {state}
          </span>
        )}
      </div>
      {!compact && <p className="mt-1 font-medium text-slate-900">{workout.title}</p>}
      {workout.type !== "rest" && <p className="mt-0.5 text-slate-600">{formatKm(workout.distance_m)}</p>}
    </Link>
  );
}

export function CalendarView({ plan, today }: { plan: Plan; today: string }) {
  const api = useTrainingApi();
  const [mode, setMode] = useState<Mode>("week");
  const [anchor, setAnchor] = useState(() =>
    today < plan.start_date ? plan.start_date : today > plan.end_date ? plan.end_date : today,
  );
  const [from, to] = range(mode, anchor);
  const state = useAsync<Calendar>(() => api.calendar(plan.id, from, to), [api, plan.id, plan.version, from, to]);
  const days = Array.from({ length: Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1 }, (_, i) =>
    addDays(from, i),
  );
  const byDay = new Map<string, PlanWorkout[]>();
  for (const workout of state.data?.workouts ?? []) {
    byDay.set(workout.date, [...(byDay.get(workout.date) ?? []), workout]);
  }
  const move = (step: number) => {
    setAnchor(mode === "week" ? addDays(anchor, 7 * step) : addMonths(anchor, step));
  };
  const title = mode === "week" ? `Week of ${formatDay(from)}` : formatMonth(anchor);

  return (
    <section aria-label="Training calendar" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => { move(-1); }} aria-label={`Previous ${mode}`}>
            ←
          </Button>
          <h2 className="min-w-48 text-center text-lg font-semibold text-slate-900">{title}</h2>
          <Button variant="secondary" onClick={() => { move(1); }} aria-label={`Next ${mode}`}>
            →
          </Button>
          <Button variant="ghost" onClick={() => { setAnchor(today); }}>
            Today
          </Button>
        </div>
        <div role="group" aria-label="Calendar view" className="flex rounded-lg border border-slate-300 text-sm">
          {(["week", "month"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => { setMode(value); }}
              className={`px-3 py-1.5 capitalize ${mode === value ? "bg-pine-800 text-white" : "bg-white text-slate-700"}`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      {state.loading && <LoadingState label="Loading calendar…" />}
      {state.error !== null && <ErrorMessage error={state.error} onRetry={state.reload} />}
      {state.data && !state.loading && (
        <>
          <div className="grid grid-cols-7 gap-2">
            {WEEKDAY_HEADERS.map((name) => (
              <div key={name} className="text-center text-xs font-semibold uppercase text-slate-500">
                {name}
              </div>
            ))}
            {days.map((day) => {
              const outside = day < plan.start_date || day > plan.end_date ||
                (mode === "month" && day.slice(0, 7) !== anchor.slice(0, 7));
              return (
                <div
                  key={day}
                  data-testid={`day-${day}`}
                  className={`min-h-24 space-y-1 rounded-lg border p-1.5 ${
                    day === state.data?.today ? "border-ember-500" : "border-slate-200"
                  } ${outside ? "bg-slate-50 opacity-60" : "bg-white"}`}
                >
                  <p className="text-xs text-slate-500">{mode === "week" ? formatDay(day) : day.slice(8)}</p>
                  {(byDay.get(day) ?? []).map((workout) => (
                    <WorkoutTile key={workout.id} workout={workout} compact={mode === "month"} />
                  ))}
                </div>
              );
            })}
          </div>
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Weekly totals</caption>
            <thead className="text-slate-500">
              <tr>
                <th className="py-1 font-medium">Week</th>
                <th className="py-1 font-medium">Focus</th>
                <th className="py-1 text-right font-medium">Planned</th>
                <th className="py-1 text-right font-medium">Completed</th>
              </tr>
            </thead>
            <tbody>
              {state.data.weeks.map((week) => (
                <tr key={week.number} className="border-t border-slate-100">
                  <td className="py-1">Week {week.number}</td>
                  <td className="py-1 text-slate-600">{week.focus ?? "–"}</td>
                  <td className="py-1 text-right">
                    {formatKm(week.planned_distance_m)} · {week.run_count} runs
                  </td>
                  <td className="py-1 text-right">
                    {formatKm(week.completed_distance_m)} · {week.completed_count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
