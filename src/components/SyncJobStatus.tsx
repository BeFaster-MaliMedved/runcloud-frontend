import { formatDateTime, type SyncJob } from "../domain/activities";

const LABELS: Record<SyncJob["status"], string> = {
  queued: "Queued",
  running: "Running",
  retry_pending: "Waiting to retry",
  completed: "Completed",
  failed: "Failed",
};

const COLORS: Record<SyncJob["status"], string> = {
  queued: "bg-slate-100 text-slate-700",
  running: "bg-sky-100 text-sky-800",
  retry_pending: "bg-amber-100 text-amber-800",
  completed: "bg-mint-100 text-pine-900",
  failed: "bg-red-100 text-red-800",
};

export function SyncJobStatus({
  job,
  compact = false,
}: {
  job: SyncJob;
  compact?: boolean;
}) {
  return (
    <div
      aria-label={`Sync ${LABELS[job.status]}`}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
    >
      <span
        className={`rounded px-2 py-0.5 text-xs font-semibold ${COLORS[job.status]}`}
      >
        {LABELS[job.status]}
      </span>
      <span className="text-slate-700">
        {job.sync_type} · {job.range_start} → {job.range_end}
      </span>
      {(job.status === "completed" || job.fetched_count > 0) && (
        <span className="text-slate-600">
          {job.imported_count} new · {job.updated_count} updated ·{" "}
          {job.skipped_count} skipped
          {job.deleted_count > 0 && ` · ${String(job.deleted_count)} removed`}
        </span>
      )}
      {!compact && job.retry_count > 0 && (
        <span className="text-slate-600">retry {job.retry_count}</span>
      )}
      <span className="ml-auto text-xs text-slate-500">
        {formatDateTime(job.finished_at ?? job.created_at)}
      </span>
      {job.error_summary && (
        <p className="w-full text-red-700">{job.error_summary}</p>
      )}
    </div>
  );
}
