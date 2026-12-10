import { useEffect, useState } from "react";
import { Link } from "react-router";

import { formatDateTime } from "../../domain/activities";
import { ACTIVE_JOB_STATUSES, type GenerationJob } from "../../domain/training";
import { useTrainingApi } from "../../hooks/useTrainingApi";
import { Button } from "../Button";
import { ErrorMessage } from "../Feedback";
import { browserTimeZone } from "./helpers";
import { IssueList } from "./TrainingBits";

const POLL_MS = 2000;

const STATUS_TEXT: Record<GenerationJob["status"], string> = {
  queued: "Waiting for a worker…",
  running: "Generating your plan…",
  validating: "Checking the plan against the training rules…",
  retry_pending: "The plan generator had a temporary problem. Retrying automatically…",
  completed: "Your draft plan is ready.",
  failed: "The plan could not be generated.",
  cancelled: "Generation was cancelled.",
};

/** Starts asynchronous generation and follows the job until it ends. */
export function GenerationPanel({ initialJob, label = "Generate my plan" }: {
  initialJob: GenerationJob | null;
  label?: string;
}) {
  const api = useTrainingApi();
  const [job, setJob] = useState<GenerationJob | null>(initialJob);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const active = job !== null && ACTIVE_JOB_STATUSES.includes(job.status);

  useEffect(() => {
    if (!job || !ACTIVE_JOB_STATUSES.includes(job.status)) {
      return;
    }
    const timer = setTimeout(() => {
      api.job(job.id).then(setJob, setError);
    }, POLL_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [api, job]);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      setJob(await api.generate(browserTimeZone()));
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (job) {
      try {
        setJob(await api.cancelJob(job.id));
      } catch (caught) {
        setError(caught);
      }
    }
  };

  return (
    <div className="space-y-3">
      {job && (
        <div aria-live="polite" className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm">
          <p className="flex items-center gap-2 font-medium text-slate-900">
            {active && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-pine-800 border-t-transparent" />
            )}
            {STATUS_TEXT[job.status]}
          </p>
          {job.status === "retry_pending" && job.next_attempt_at && (
            <p className="text-slate-600">
              Next attempt {formatDateTime(job.next_attempt_at)} (attempt {job.attempts} of {job.max_attempts}).
            </p>
          )}
          {job.error && <p className="text-red-700">{job.error.message}</p>}
          <IssueList issues={job.warnings} title="Things to know about this plan" />
          {job.status === "completed" && job.draft_id && (
            <Link
              to={`/plan/drafts/${job.draft_id}`}
              className="inline-block rounded-lg bg-pine-800 px-4 py-2 font-semibold text-white"
            >
              Preview the draft
            </Link>
          )}
          {active && (
            <Button variant="secondary" onClick={() => void cancel()}>
              Cancel
            </Button>
          )}
        </div>
      )}
      <ErrorMessage error={error} />
      {!active && (
        <Button onClick={() => void start()} disabled={busy}>
          {job && (job.status === "failed" || job.status === "cancelled") ? "Try again" : label}
        </Button>
      )}
    </div>
  );
}
