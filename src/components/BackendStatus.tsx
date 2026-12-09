import { BACKEND_SERVICES } from "../api/services";
import { config } from "../config";
import { useBackendStatus } from "../hooks/useBackendStatus";
import { ServiceStatusCard } from "./ServiceStatusCard";

export function BackendStatus() {
  const { results, checking, checkedAt, refresh } = useBackendStatus();
  const operational = results?.filter((r) => r.state === "operational").length ?? 0;
  const allUp = results !== null && operational === results.length;

  return (
    <section aria-labelledby="backend-status-heading" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="backend-status-heading" className="text-xl font-semibold text-slate-900">
            Backend connectivity
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Live readiness checks through the API gateway at{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">{config.apiBaseUrl}</code>
          </p>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={checking}
          className="rounded-lg bg-pine-800 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-pine-900 disabled:cursor-wait disabled:opacity-60"
        >
          {checking ? "Checking…" : "Check again"}
        </button>
      </div>

      {results === null ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {BACKEND_SERVICES.map((service) => (
            <li
              key={service.id}
              className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white"
            />
          ))}
          <span className="sr-only">Checking services…</span>
        </ul>
      ) : (
        <>
          <p
            role="status"
            className={`rounded-lg px-4 py-3 text-sm font-medium ${
              allUp ? "bg-emerald-50 text-emerald-900" : "bg-rose-50 text-rose-900"
            }`}
          >
            {operational} of {results.length} services operational
            {checkedAt && (
              <span className="font-normal opacity-70">
                {" "}
                · checked at {checkedAt.toLocaleTimeString()}
              </span>
            )}
          </p>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((health) => (
              <ServiceStatusCard key={health.service.id} health={health} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
