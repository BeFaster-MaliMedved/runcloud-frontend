import { type FormEvent, useCallback, useEffect, useState } from "react";
import { Link } from "react-router";

import { Button } from "../components/Button";
import {
  ErrorMessage,
  LoadingState,
  SuccessMessage,
} from "../components/Feedback";
import { SyncJobStatus } from "../components/SyncJobStatus";
import {
  ACTIVE_JOB_STATUSES,
  type Connection,
  DEMO_SCENARIOS,
  formatDateTime,
  type SyncJob,
} from "../domain/activities";
import { useActivitiesApi } from "../hooks/useActivitiesApi";
import { useAsync } from "../hooks/useAsync";

const POLL_MS = 2000;
const STATUS_TEXT: Record<Connection["status"], string> = {
  not_connected: "Not connected",
  connected: "Connected",
  error: "Last sync failed",
  reauthorization_required: "Reconnection required",
};

function GarminKeyForm({
  onConnect,
}: {
  onConnect: (apiKey: string) => Promise<void>;
}) {
  const [apiKey, setApiKey] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (apiKey.trim().length < 8) {
      setError(
        new Error("Paste the Personal API key you created in Garmin Connect."),
      );
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConnect(apiKey.trim());
      setApiKey("");
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      className="space-y-3"
    >
      <ol className="list-inside list-decimal space-y-1 text-sm text-slate-600">
        <li>
          In Garmin Connect (web) open{" "}
          <strong>Settings → Personal API Key</strong>, accept the terms and
          create a key (you choose how long it is valid).
        </li>
        <li>
          Paste it below. RunCloud checks it with Garmin and stores it
          encrypted.
        </li>
        <li>
          To revoke access at any time, delete the key in Garmin Connect or
          disconnect here.
        </li>
      </ol>
      <label className="block text-sm">
        <span className="font-medium text-slate-900">
          Garmin Personal API key
        </span>
        <input
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={apiKey}
          onChange={(event) => {
            setApiKey(event.target.value);
          }}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
        />
      </label>
      <p className="text-xs text-slate-500">
        Never enter your Garmin password here: RunCloud does not ask for it. The
        Personal API is intended for your own data.
      </p>
      <ErrorMessage error={error} />
      <Button type="submit" disabled={busy}>
        {busy ? "Checking with Garmin…" : "Connect Garmin"}
      </Button>
    </form>
  );
}

function DemoForm({
  onConnect,
}: {
  onConnect: (scenario: string) => Promise<void>;
}) {
  const [scenario, setScenario] = useState<string>("normal");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onConnect(scenario);
    } catch (caught) {
      setError(caught);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-3">
      <p className="text-sm text-slate-600">
        No Garmin device? Use generated sample runs. They are labelled{" "}
        <strong>Demo</strong> everywhere and never mixed up with real Garmin
        data.
      </p>
      <label className="block text-sm">
        <span className="font-medium text-slate-900">Demo scenario</span>
        <select
          value={scenario}
          onChange={(event) => {
            setScenario(event.target.value);
          }}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
        >
          {DEMO_SCENARIOS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <ErrorMessage error={error} />
      <Button type="submit" variant="secondary" disabled={busy}>
        {busy ? "Connecting…" : "Use demo data"}
      </Button>
    </form>
  );
}

export function GarminPage() {
  const api = useActivitiesApi();
  const connection = useAsync(() => api.getConnection(), [api]);
  const history = useAsync(() => api.history(10), [api]);
  const [job, setJob] = useState<SyncJob | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeJobId = job?.id ?? connection.data?.active_job_id ?? null;
  const reloadAll = useCallback(() => {
    connection.reload();
    history.reload();
  }, [connection, history]);

  // Poll the active job until it finishes, then refresh status and history.
  useEffect(() => {
    if (!activeJobId) {
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const current = await api.getJob(activeJobId);
        if (cancelled) {
          return;
        }
        setJob(current);
        if (ACTIVE_JOB_STATUSES.includes(current.status)) {
          timer = setTimeout(() => void poll(), POLL_MS);
        } else {
          setJob(null);
          setNotice(
            current.status === "completed"
              ? `Sync finished: ${current.imported_count} new, ${current.updated_count} updated${
                  current.deleted_count > 0 ? `, ${String(current.deleted_count)} removed` : ""
                }.`
              : null,
          );
          reloadAll();
        }
      } catch (caught) {
        if (!cancelled) {
          setActionError(caught);
        }
      }
    };
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when the job changes
  }, [api, activeJobId]);

  const act = async (action: () => Promise<void>) => {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await action();
    } catch (caught) {
      setActionError(caught);
    } finally {
      setBusy(false);
    }
  };

  const connect = async (request: Parameters<typeof api.connect>[0]) => {
    setActionError(null);
    setNotice(null);
    const result = await api.connect(request);
    connection.setData(result);
    history.reload();
  };

  const current = connection.data;
  const connected = current !== null && current.status !== "not_connected";
  const syncing = job !== null && ACTIVE_JOB_STATUSES.includes(job.status);

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Garmin connection</h1>
        <p className="mt-2 text-sm text-slate-600">
          Import your runs automatically. Only running activities are imported;
          cycling, walking and other sports are ignored.
        </p>
      </div>

      {connection.loading && !current && <LoadingState />}
      {connection.error !== null && (
        <ErrorMessage error={connection.error} onRetry={connection.reload} />
      )}

      {current && (
        <section
          aria-label="Connection status"
          className="rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-slate-600">Status</p>
              <p className="text-lg font-semibold text-slate-900">
                {STATUS_TEXT[current.status]}
                {current.demo && (
                  <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold uppercase text-amber-800">
                    Demo data
                  </span>
                )}
              </p>
              {connected && (
                <p className="mt-1 text-sm text-slate-600">
                  {current.demo
                    ? `Demo scenario: ${current.scenario ?? "normal"}`
                    : "Garmin Connect Personal API"}
                  {" · "}Last successful sync:{" "}
                  {formatDateTime(current.last_successful_sync_at)}
                </p>
              )}
            </div>
            {connected && (
              <div className="flex gap-2">
                <Button
                  disabled={
                    busy ||
                    syncing ||
                    current.status === "reauthorization_required"
                  }
                  onClick={() =>
                    void act(async () => {
                      const result = await api.requestSync();
                      setJob(result.job);
                      history.reload();
                    })
                  }
                >
                  {syncing ? "Syncing…" : "Sync now"}
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() =>
                    void act(async () => {
                      await api.disconnect();
                      setJob(null);
                      reloadAll();
                    })
                  }
                >
                  Disconnect
                </Button>
              </div>
            )}
          </div>
          {current.last_error && current.status !== "connected" && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {current.last_error}
            </p>
          )}
          {current.status === "reauthorization_required" && (
            <p className="mt-2 text-sm text-slate-600">
              Connect again below with a new key (or another demo scenario).
            </p>
          )}
          {job && (
            <div className="mt-4">
              <SyncJobStatus job={job} />
            </div>
          )}
          <div className="mt-4 space-y-2">
            <ErrorMessage error={actionError} />
            {notice && <SuccessMessage>{notice}</SuccessMessage>}
          </div>
        </section>
      )}

      {current && current.status !== "connected" && (
        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="mb-3 font-semibold text-slate-900">
              Connect Garmin
            </h2>
            <GarminKeyForm
              onConnect={(apiKey) =>
                connect({ provider: "garmin_personal", api_key: apiKey })
              }
            />
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="mb-3 font-semibold text-slate-900">
              Try with demo data
            </h2>
            <DemoForm
              onConnect={(scenario) => connect({ provider: "demo", scenario })}
            />
          </section>
        </div>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900">Sync history</h2>
          <Link
            to="/activities"
            className="text-sm font-medium text-pine-800 underline"
          >
            View activities
          </Link>
        </div>
        {history.error !== null && (
          <ErrorMessage error={history.error} onRetry={history.reload} />
        )}
        {history.data?.length === 0 && (
          <p className="text-sm text-slate-600">No synchronizations yet.</p>
        )}
        <ul className="space-y-2">
          {history.data?.map((item) => (
            <li key={item.id}>
              <SyncJobStatus job={item} compact />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
