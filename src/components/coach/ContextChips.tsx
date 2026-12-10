import type { ContextSummary } from "../../domain/coach";

const UNAVAILABLE: Record<string, string> = {
  plan: "training plan",
  activities: "activities",
  profile: "profile",
};

/** Which context the coach used for an answer (no prompts, no raw data). */
export function ContextChips({ summary }: { summary: ContextSummary }) {
  const chips: string[] = [];
  if (summary.race) {
    const weeks = summary.weeks_to_race === null ? "" : ` · ${String(summary.weeks_to_race)} weeks to go`;
    chips.push(`🏁 ${summary.race}${weeks}`);
  }
  if (summary.current_week !== null && summary.total_weeks) {
    chips.push(`Week ${String(summary.current_week)} of ${String(summary.total_weeks)}`);
  }
  if (summary.plan_version !== null) {
    chips.push(`Plan v${String(summary.plan_version)} · ${String(summary.upcoming_workouts)} upcoming workouts`);
  }
  if (summary.sources.activities === "ok") {
    chips.push(`${String(summary.recent_activities)} recent runs`);
  }
  const missing = Object.entries(summary.sources)
    .filter(([, state]) => state === "unavailable")
    .map(([source]) => UNAVAILABLE[source] ?? source);
  if (chips.length === 0 && missing.length === 0) {
    return null;
  }
  return (
    <div aria-label="Context used" className="mt-2 flex flex-wrap gap-1.5 text-xs">
      {chips.map((chip) => (
        <span key={chip} className="rounded-full border border-pine-800/15 bg-pine-800/5 px-2 py-0.5 text-pine-900">
          {chip}
        </span>
      ))}
      {missing.map((source) => (
        <span key={source} className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-amber-900">
          {source} unavailable
        </span>
      ))}
    </div>
  );
}
