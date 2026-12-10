import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { Button } from "../components/Button";
import { FeedbackForm } from "../components/coach/FeedbackForm";
import { ErrorMessage, LoadingState } from "../components/Feedback";
import { ManualActivityForm } from "../components/ManualActivityForm";
import { SourceBadge } from "../components/SourceBadge";
import {
  type Activity,
  formatDateTime,
  formatDistance,
  formatDuration,
  formatPace,
  toManualInput,
} from "../domain/activities";
import { useActivitiesApi } from "../hooks/useActivitiesApi";
import { useAsync } from "../hooks/useAsync";
import { useCoachApi } from "../hooks/useCoachApi";

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <dt className="text-xs uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-lg font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

function FeedbackSection({ activityId }: { activityId: string }) {
  const coach = useCoachApi();
  const state = useAsync(() => coach.feedbackFor(activityId), [coach, activityId]);
  const existing = state.data?.items[0] ?? null;
  return (
    <section aria-label="How did it feel?" className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-slate-900">How did it feel?</h2>
      <p className="mb-4 text-sm text-slate-600">Your AI Coach uses this feedback when you chat.</p>
      {state.loading ? (
        <LoadingState />
      ) : state.error !== null ? (
        <ErrorMessage error={state.error} onRetry={state.reload} />
      ) : (
        <FeedbackForm
          api={coach}
          activityId={activityId}
          existing={existing}
          onSaved={(feedback) => {
            state.setData({ items: [feedback], total: 1, page: 1, page_size: 20 });
          }}
        />
      )}
    </section>
  );
}

function offsetLabel(minutes: number): string {
  const sign = minutes < 0 ? "−" : "+";
  const abs = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

function Details({ activity }: { activity: Activity }) {
  const time = activity.local_start_time.slice(11, 16);
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Metric label="Distance" value={formatDistance(activity.distance_m)} />
      <Metric
        label="Moving time"
        value={formatDuration(activity.moving_duration_s)}
      />
      <Metric
        label="Elapsed time"
        value={formatDuration(activity.elapsed_duration_s)}
      />
      <Metric
        label="Average pace"
        value={formatPace(activity.average_pace_s_per_km)}
      />
      <Metric
        label="Avg / max HR"
        value={`${activity.average_heart_rate ?? "–"} / ${activity.max_heart_rate ?? "–"} bpm`}
      />
      <Metric
        label="Elevation gain"
        value={
          activity.elevation_gain_m === null
            ? "–"
            : `${Math.round(activity.elevation_gain_m)} m`
        }
      />
      <Metric
        label="Calories"
        value={
          activity.calories === null
            ? "–"
            : `${Math.round(activity.calories)} kcal`
        }
      />
      <Metric
        label="Start (local)"
        value={`${activity.local_date} ${time} (${offsetLabel(activity.utc_offset_minutes)})`}
      />
      <Metric label="Type" value={activity.activity_type.replace(/_/g, " ")} />
    </dl>
  );
}

export function ActivityDetailPage() {
  const { activityId = "" } = useParams();
  const api = useActivitiesApi();
  const navigate = useNavigate();
  const state = useAsync(() => api.get(activityId), [api, activityId]);
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState<unknown>(null);

  const activity = state.data;
  return (
    <div className="max-w-3xl space-y-6">
      <Link
        to="/activities"
        className="text-sm font-medium text-pine-800 underline"
      >
        ← All activities
      </Link>
      {state.loading && <LoadingState />}
      {state.error !== null && <ErrorMessage error={state.error} />}
      {activity && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {activity.name ?? activity.activity_type.replace(/_/g, " ")}{" "}
                <SourceBadge source={activity.source} />
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {activity.source === "demo" && "Generated demo data. "}
                {activity.source === "garmin" &&
                  "Imported from Garmin Connect. "}
                Last updated {formatDateTime(activity.updated_at)}
              </p>
            </div>
            {activity.editable && !editing && (
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setEditing(true);
                  }}
                >
                  Edit
                </Button>
                <Button
                  variant="danger"
                  onClick={() =>
                    void (async () => {
                      if (!window.confirm("Delete this run?")) {
                        return;
                      }
                      try {
                        await api.deleteManual(activity.id);
                        await navigate("/activities");
                      } catch (caught) {
                        setActionError(caught);
                      }
                    })()
                  }
                >
                  Delete
                </Button>
              </div>
            )}
          </div>
          <ErrorMessage error={actionError} />
          {editing ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
              <ManualActivityForm
                initial={{
                  local_date: activity.local_date,
                  start_time: activity.local_start_time.slice(11, 16),
                  distance_km: String(activity.distance_m / 1000),
                  duration: formatDuration(activity.elapsed_duration_s),
                  name: activity.name ?? "",
                  average_heart_rate: activity.average_heart_rate
                    ? String(activity.average_heart_rate)
                    : "",
                }}
                submitLabel="Save changes"
                onCancel={() => {
                  setEditing(false);
                }}
                onSubmit={async (draft) => {
                  const updated = await api.updateManual(
                    activity.id,
                    toManualInput(draft),
                  );
                  state.setData(updated);
                  setEditing(false);
                }}
              />
            </section>
          ) : (
            <Details activity={activity} />
          )}
          <FeedbackSection activityId={activity.id} />
        </>
      )}
    </div>
  );
}
