import { useMemo, useState } from "react";
import { Link } from "react-router";

import { ErrorMessage, LoadingState } from "../components/Feedback";
import { PaceTrendChart, PlannedVsActualChart, WeeklyMileageChart } from "../components/progress/charts";
import { AdherenceSection, OverviewCards, RecentRuns, SyncStatusBanner } from "../components/progress/sections";
import { type DateRange, presetRange, RANGE_PRESETS, type RangePreset, rangeError } from "../domain/progress";
import { useProgressDashboard } from "../hooks/useProgress";

export function ProgressPage({ today = new Date() }: { today?: Date }) {
  const [preset, setPreset] = useState<RangePreset>("8w");
  const [custom, setCustom] = useState<DateRange>(() => presetRange("8w", today));
  const [applied, setApplied] = useState<DateRange>(custom);
  const customError = preset === "custom" ? rangeError(custom) : null;

  const range = useMemo(
    () => (preset === "custom" ? applied : presetRange(preset, today)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `today` is fixed for the page's life
    [preset, applied],
  );
  const { data, error, loading, refresh } = useProgressDashboard(range);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Progress</h1>
        <p className="mt-2 text-sm text-slate-600">
          Weekly volume, pace, frequency and how your runs compare with your training plan.
        </p>
      </div>

      <form
        aria-label="Time range"
        className="flex flex-wrap items-end gap-3 text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          if (!customError) {
            setApplied(custom);
          }
        }}
      >
        <div role="group" aria-label="Period" className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
          {RANGE_PRESETS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={preset === item.value}
              onClick={() => {
                setPreset(item.value);
              }}
              className={`rounded-md px-3 py-1.5 font-medium ${
                preset === item.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {preset === "custom" && (
          <>
            <label>
              <span className="mr-2 font-medium text-slate-900">From</span>
              <input
                type="date"
                value={custom.from}
                onChange={(event) => {
                  setCustom({ ...custom, from: event.target.value });
                }}
                className="rounded-lg border border-slate-300 px-2 py-1"
              />
            </label>
            <label>
              <span className="mr-2 font-medium text-slate-900">To</span>
              <input
                type="date"
                value={custom.to}
                onChange={(event) => {
                  setCustom({ ...custom, to: event.target.value });
                }}
                className="rounded-lg border border-slate-300 px-2 py-1"
              />
            </label>
            <button
              type="submit"
              disabled={customError !== null}
              className="rounded-lg bg-pine-800 px-3 py-1.5 font-semibold text-white disabled:opacity-50"
            >
              Apply
            </button>
            {customError && (
              <p role="alert" className="w-full text-sm text-red-700">
                {customError}
              </p>
            )}
          </>
        )}
      </form>

      {error ? (
        <ErrorMessage error={error} onRetry={refresh} />
      ) : !data ? (
        <LoadingState label="Loading your analytics…" />
      ) : (
        <Dashboard data={data} loading={loading} onRefresh={refresh} />
      )}
    </div>
  );
}

function Dashboard({
  data,
  loading,
  onRefresh,
}: {
  data: NonNullable<ReturnType<typeof useProgressDashboard>["data"]>;
  loading: boolean;
  onRefresh: () => void;
}) {
  const overview = data.progressOverview;
  return (
    <div className={`space-y-6 ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
      <SyncStatusBanner sync={overview.sync} onRefresh={onRefresh} refreshing={loading} />
      {!overview.hasData ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <h2 className="font-semibold text-slate-900">No analytics yet</h2>
          <p className="mt-2 text-sm text-slate-600">
            Your statistics appear here once you have runs or a training plan.
          </p>
          <div className="mt-4 flex justify-center gap-4 text-sm font-medium">
            <Link to="/garmin" className="text-pine-800 underline">
              Connect Garmin
            </Link>
            <Link to="/activities/new" className="text-pine-800 underline">
              Add a run
            </Link>
            <Link to="/plan" className="text-pine-800 underline">
              Create a training plan
            </Link>
          </div>
        </section>
      ) : (
        <>
          <OverviewCards overview={overview} />
          <div className="grid gap-4 lg:grid-cols-2">
            <WeeklyMileageChart weeks={data.weeklyProgress} />
            <PaceTrendChart points={data.paceTrend} />
          </div>
          <PlannedVsActualChart weeks={data.plannedVsActual} />
          <div className="grid gap-4 lg:grid-cols-2">
            <AdherenceSection adherence={data.trainingAdherence} frequency={data.runningFrequency} />
            <RecentRuns runs={data.activities.items} total={data.activities.total} />
          </div>
        </>
      )}
    </div>
  );
}
