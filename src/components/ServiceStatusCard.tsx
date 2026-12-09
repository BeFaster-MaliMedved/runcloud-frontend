import type { ServiceHealth, ServiceState } from "../types/health";

const STATE_STYLES: Record<ServiceState, { label: string; dot: string; badge: string }> = {
  operational: {
    label: "Operational",
    dot: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
  },
  not_ready: {
    label: "Not ready",
    dot: "bg-amber-500",
    badge: "bg-amber-50 text-amber-800 ring-amber-600/20",
  },
  unreachable: {
    label: "Unreachable",
    dot: "bg-rose-500",
    badge: "bg-rose-50 text-rose-800 ring-rose-600/20",
  },
};

export function ServiceStatusCard({ health }: { health: ServiceHealth }) {
  const style = STATE_STYLES[health.state];
  return (
    <li
      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      data-testid={`service-${health.service.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">{health.service.name}</h3>
          <code className="text-xs text-slate-500">{health.service.prefix}</code>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${style.badge}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
          {style.label}
        </span>
      </div>
      <p className="text-sm text-slate-600">{health.detail}</p>
      <p className="text-xs text-slate-400">
        {health.httpStatus !== null ? `HTTP ${health.httpStatus}` : "No response"}
        {health.latencyMs !== null && ` · ${health.latencyMs} ms`}
      </p>
    </li>
  );
}
