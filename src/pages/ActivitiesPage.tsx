import { useState } from "react";
import { Link } from "react-router";

import { Button } from "../components/Button";
import { ErrorMessage, LoadingState } from "../components/Feedback";
import { SourceBadge } from "../components/SourceBadge";
import {
  type ActivitySource,
  formatDistance,
  formatDuration,
  formatPace,
  type SortField,
  type SortOrder,
} from "../domain/activities";
import { useActivitiesApi } from "../hooks/useActivitiesApi";
import { useAsync } from "../hooks/useAsync";

const PAGE_SIZE = 20;
const SORTS: { value: `${SortField}:${SortOrder}`; label: string }[] = [
  { value: "date:desc", label: "Newest first" },
  { value: "date:asc", label: "Oldest first" },
  { value: "distance:desc", label: "Longest first" },
  { value: "duration:desc", label: "Longest duration first" },
  { value: "pace:asc", label: "Fastest pace first" },
];

export function ActivitiesPage() {
  const api = useActivitiesApi();
  const [page, setPage] = useState(1);
  const [sort, setSort] =
    useState<(typeof SORTS)[number]["value"]>("date:desc");
  const [source, setSource] = useState<ActivitySource | "">("");
  const [sortBy, order] = sort.split(":") as [SortField, SortOrder];
  const state = useAsync(
    () => api.list({ page, pageSize: PAGE_SIZE, sortBy, order, source }),
    [api, page, sortBy, order, source],
  );
  const pages = state.data
    ? Math.max(1, Math.ceil(state.data.total / PAGE_SIZE))
    : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Activities</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your runs from Garmin, demo data and manual entries.{" "}
            <Link to="/garmin" className="font-medium text-pine-800 underline">
              Garmin connection
            </Link>
          </p>
        </div>
        <Link
          to="/activities/new"
          className="rounded-lg bg-ember-500 px-4 py-2 text-sm font-semibold text-white hover:bg-ember-400"
        >
          Add run manually
        </Link>
      </div>

      <div className="flex flex-wrap gap-3 text-sm">
        <label>
          <span className="mr-2 font-medium text-slate-900">Sort</span>
          <select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value as typeof sort);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-2 py-1.5"
          >
            {SORTS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="mr-2 font-medium text-slate-900">Source</span>
          <select
            value={source}
            onChange={(event) => {
              setSource(event.target.value as ActivitySource | "");
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-2 py-1.5"
          >
            <option value="">All</option>
            <option value="garmin">Garmin</option>
            <option value="demo">Demo</option>
            <option value="manual">Manual</option>
          </select>
        </label>
      </div>

      {state.loading && <LoadingState />}
      {state.error !== null && (
        <ErrorMessage error={state.error} onRetry={state.reload} />
      )}
      {state.data && !state.loading && state.data.total === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          <p>No activities yet.</p>
          <p className="mt-2">
            <Link to="/garmin" className="font-medium text-pine-800 underline">
              Connect Garmin or demo data
            </Link>{" "}
            or{" "}
            <Link
              to="/activities/new"
              className="font-medium text-pine-800 underline"
            >
              add a run manually
            </Link>
            .
          </p>
        </div>
      )}
      {state.data && !state.loading && state.data.total > 0 && (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Activity</th>
                  <th className="px-4 py-3 text-right font-medium">Distance</th>
                  <th className="px-4 py-3 text-right font-medium">Duration</th>
                  <th className="px-4 py-3 text-right font-medium">Pace</th>
                  <th className="px-4 py-3 text-right font-medium">Avg HR</th>
                </tr>
              </thead>
              <tbody>
                {state.data.items.map((activity) => (
                  <tr
                    key={activity.id}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {activity.local_date}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/activities/${activity.id}`}
                        className="font-medium text-pine-800 underline"
                      >
                        {activity.name ??
                          activity.activity_type.replace(/_/g, " ")}
                      </Link>{" "}
                      <SourceBadge source={activity.source} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {formatDistance(activity.distance_m)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {formatDuration(
                        activity.moving_duration_s ??
                          activity.elapsed_duration_s,
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {formatPace(activity.average_pace_s_per_km)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {activity.average_heart_rate ?? "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav
            aria-label="Pagination"
            className="flex items-center justify-between text-sm text-slate-600"
          >
            <span>
              {state.data.total} activities · page {page} of {pages}
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => {
                  setPage(page - 1);
                }}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                disabled={page >= pages}
                onClick={() => {
                  setPage(page + 1);
                }}
              >
                Next
              </Button>
            </div>
          </nav>
        </>
      )}
    </div>
  );
}
