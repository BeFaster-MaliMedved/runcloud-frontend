import { type ActivitySource, SOURCE_LABELS } from "../domain/activities";

const STYLES: Record<ActivitySource, string> = {
  garmin: "bg-sky-100 text-sky-800",
  manual: "bg-slate-100 text-slate-700",
  demo: "bg-amber-100 text-amber-800",
};

export function SourceBadge({ source }: { source: ActivitySource }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase ${STYLES[source]}`}
    >
      {SOURCE_LABELS[source]}
    </span>
  );
}
