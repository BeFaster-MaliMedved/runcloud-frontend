import { Link } from "react-router";

import { formatDuration } from "../../domain/activities";
import {
  type Adherence,
  dateTime,
  type Frequency,
  formatChange,
  formatPaceMinKm,
  formatPct,
  km,
  type Overview,
  type RunSummary,
  shortDate,
  SYNC_LABELS,
  type SyncStatus,
} from "../../domain/progress";

function Card({ label, value, note }: { label: string; value: string; note?: string | null }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      {note && <p className="mt-1 text-xs text-slate-600">{note}</p>}
    </div>
  );
}

export function OverviewCards({ overview }: { overview: Overview }) {
  const { thisWeek, previousWeek, adherenceLast4Weeks: adherence } = overview;
  const change = formatChange(overview.distanceChangePct);
  return (
    <section aria-label="This week" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card
        label="Distance this week"
        value={km(thisWeek.distanceM)}
        note={change ? `${change} vs last week (${km(previousWeek.distanceM)})` : `Last week: ${km(previousWeek.distanceM)}`}
      />
      <Card label="Runs this week" value={String(thisWeek.runCount)} note={`Last week: ${String(previousWeek.runCount)}`} />
      <Card
        label="Average pace this week"
        value={formatPaceMinKm(thisWeek.averagePaceSPerKm)}
        note={thisWeek.averagePaceSPerKm === null ? "No runs with distance yet" : "Total time / total distance"}
      />
      <Card
        label="Plan adherence (4 weeks)"
        value={formatPct(adherence.adherencePct)}
        note={
          adherence.eligibleWorkouts > 0
            ? `${String(adherence.completedWorkouts)} of ${String(adherence.eligibleWorkouts)} workouts done`
            : "No planned workouts were due yet"
        }
      />
    </section>
  );
}

export function AdherenceSection({ adherence, frequency }: { adherence: Adherence; frequency: Frequency }) {
  const rows: [string, string][] = [
    ["Eligible scheduled workouts", String(adherence.eligibleWorkouts)],
    ["Completed", String(adherence.completedWorkouts)],
    ["Missed", String(adherence.missedWorkouts)],
    ["Completed with a recorded run", String(adherence.completedWithActivity)],
    ["Marked done manually", String(adherence.manuallyCompleted)],
    ["Not due yet", String(adherence.upcomingWorkouts)],
  ];
  return (
    <section aria-label="Training adherence" className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-slate-900">Training adherence</h2>
        <p className="text-3xl font-bold text-slate-900" aria-label="Adherence percentage">
          {formatPct(adherence.adherencePct)}
        </p>
      </div>
      {adherence.eligibleWorkouts === 0 ? (
        <p className="mt-2 text-sm text-slate-600">
          No planned run workouts were due in this period, so there is no adherence to report.
        </p>
      ) : (
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"
          role="img"
          aria-label={`${String(adherence.completedWorkouts)} of ${String(adherence.eligibleWorkouts)} completed`}
        >
          <div
            className="h-full rounded-full bg-teal-600"
            style={{ width: `${String(adherence.adherencePct ?? 0)}%` }}
          />
        </div>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2 border-b border-slate-100 py-1">
            <dt className="text-slate-600">{label}</dt>
            <dd className="font-medium text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-slate-500">{adherence.definition}</p>
      <h3 className="mt-5 text-sm font-semibold text-slate-900">Running frequency</h3>
      <p className="mt-1 text-sm text-slate-600">
        {frequency.runs} runs on {frequency.activeDays} days · {frequency.averageRunsPerWeek.toFixed(1)} runs per week ·{" "}
        {frequency.weeksWithRuns} of {frequency.weeks} weeks with a run · current streak{" "}
        {frequency.currentStreakWeeks} {frequency.currentStreakWeeks === 1 ? "week" : "weeks"}
      </p>
    </section>
  );
}

export function RecentRuns({ runs, total }: { runs: RunSummary[]; total: number }) {
  return (
    <section aria-label="Runs in this period" className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold text-slate-900">Runs in this period</h2>
        <span className="text-xs text-slate-500">
          {runs.length < total ? `latest ${String(runs.length)} of ${String(total)}` : `${String(total)} total`}
        </span>
      </div>
      {runs.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No runs in this period.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100 text-sm">
          {runs.map((run) => (
            <li key={run.activityId} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Link to={`/activities/${run.activityId}`} className="font-medium text-pine-800 underline">
                {shortDate(run.localDate)} · {km(run.distanceM)}
              </Link>
              <span className="text-slate-600">
                {formatDuration(run.movingDurationS ?? run.elapsedDurationS)} · {formatPaceMinKm(run.paceSPerKm)}
                {run.paceBasis === "elapsed" && " (total time)"}
                {run.matchedWorkoutType && ` · planned ${run.matchedWorkoutType}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const SYNC_STYLES: Record<SyncStatus["state"], string> = {
  synchronized: "border-teal-200 bg-teal-50 text-teal-900",
  catching_up: "border-sky-200 bg-sky-50 text-sky-900",
  unknown: "border-slate-200 bg-slate-50 text-slate-800",
  incomplete: "border-amber-200 bg-amber-50 text-amber-900",
  stalled: "border-amber-200 bg-amber-50 text-amber-900",
};

export function SyncStatusBanner({ sync, onRefresh, refreshing }: { sync: SyncStatus; onRefresh: () => void; refreshing: boolean }) {
  return (
    <section
      aria-label="Analytics status"
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${SYNC_STYLES[sync.state]}`}
    >
      <div>
        <p>
          <span className="font-semibold">{SYNC_LABELS[sync.state]}</span> · {sync.message}
        </p>
        <p className="mt-0.5 text-xs opacity-80">
          Last updated {dateTime(sync.lastProcessedAt)}. Newly imported runs and plan changes usually appear within a few
          seconds.
        </p>
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        className="rounded-lg border border-current px-3 py-1 font-medium disabled:opacity-50"
      >
        {refreshing ? "Refreshing…" : "Refresh"}
      </button>
    </section>
  );
}
