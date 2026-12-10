import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  formatPaceMinKm,
  km,
  kmValue,
  type PacePoint,
  paceTick,
  shortDate,
  type WeekComparison,
  type WeekVolume,
} from "../../domain/progress";

/** Validated palette (dataviz validator, light surface): all checks pass. */
export const ACTUAL_COLOR = "#0d9488";
export const PLANNED_COLOR = "#c2410c";
const GRID = "#e2e8f0";
const AXIS = { fontSize: 12, fill: "#475569" };
const SIZE = { width: 640, height: 240 };

function ChartCard({
  title,
  subtitle,
  children,
  table,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  table: ReactNode;
}) {
  return (
    <section aria-label={title} className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold text-slate-900">{title}</h2>
      {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
      <div className="mt-4 h-60" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" initialDimension={SIZE}>
          {children as React.ReactElement}
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-xs text-slate-600">
        <summary className="cursor-pointer">Show as table</summary>
        {table}
      </details>
    </section>
  );
}

function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <table className="mt-2 w-full text-left">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {head.map((cell) => (
            <th key={cell} className="py-1 pr-3 font-medium">
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>
            {row.map((cell, index) => (
              <td key={`${row[0]}-${String(index)}`} className="py-0.5 pr-3">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function WeeklyMileageChart({ weeks }: { weeks: WeekVolume[] }) {
  const data = weeks.map((w) => ({ week: shortDate(w.weekStart), km: kmValue(w.distanceM), runs: w.runCount }));
  return (
    <ChartCard
      title="Weekly distance"
      subtitle="Kilometres per ISO week (Monday to Sunday)"
      table={
        <DataTable
          caption="Weekly distance"
          head={["Week of", "Distance", "Runs"]}
          rows={weeks.map((w) => [shortDate(w.weekStart), km(w.distanceM), String(w.runCount)])}
        />
      }
    >
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="week" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={40} unit=" km" />
        <Tooltip
          cursor={{ fill: "#f1f5f9" }}
          formatter={(value) => [`${String(value)} km`, "Distance"]}
        />
        <Bar dataKey="km" name="Distance" fill={ACTUAL_COLOR} radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ChartCard>
  );
}

export function PaceTrendChart({ points }: { points: PacePoint[] }) {
  // Weeks without runs have no pace: a gap in the line, never a fake 0.
  const data = points.map((p) => ({ week: shortDate(p.periodStart), pace: p.averagePaceSPerKm }));
  const elapsedRuns = points.reduce((sum, p) => sum + p.paceElapsedRuns, 0);
  return (
    <ChartCard
      title="Average pace"
      subtitle={
        "min/km per week, distance-weighted; lower is faster. Pace depends on run type, terrain " +
        "and conditions, so a faster average is not by itself proof of better fitness." +
        (elapsedRuns > 0
          ? ` ${String(elapsedRuns)} run(s) without recorded moving time use their total duration.`
          : "")
      }
      table={
        <DataTable
          caption="Average pace"
          head={["Week of", "Pace", "Runs"]}
          rows={points.map((p) => [
            shortDate(p.periodStart),
            formatPaceMinKm(p.averagePaceSPerKm),
            String(p.runCount),
          ])}
        />
      }
    >
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="week" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
        <YAxis
          tick={AXIS}
          tickLine={false}
          axisLine={false}
          width={44}
          domain={["dataMin - 15", "dataMax + 15"]}
          tickFormatter={(value: number) => paceTick(value)}
          label={{ value: "min/km", angle: -90, position: "insideLeft", style: AXIS }}
        />
        <Tooltip formatter={(value) => [formatPaceMinKm(Number(value)), "Pace"]} />
        <Line
          type="monotone"
          dataKey="pace"
          name="Pace"
          stroke={ACTUAL_COLOR}
          strokeWidth={2}
          dot={{ r: 4, fill: ACTUAL_COLOR, stroke: "#fff", strokeWidth: 2 }}
          connectNulls={false}
        />
      </LineChart>
    </ChartCard>
  );
}

export function PlannedVsActualChart({ weeks }: { weeks: WeekComparison[] }) {
  const data = weeks.map((w) => ({
    week: shortDate(w.weekStart),
    planned: kmValue(w.plannedDistanceM),
    actual: kmValue(w.actualDistanceM),
  }));
  return (
    <ChartCard
      title="Planned vs actual distance"
      subtitle="Planned run workouts versus all recorded runs, per week"
      table={
        <DataTable
          caption="Planned vs actual distance"
          head={["Week of", "Planned", "Actual", "Completed", "Missed", "Unplanned runs"]}
          rows={weeks.map((w) => [
            shortDate(w.weekStart),
            km(w.plannedDistanceM),
            km(w.actualDistanceM),
            `${String(w.completedWorkouts)}/${String(w.eligibleWorkouts)}`,
            String(w.missedWorkouts),
            String(w.unplannedRuns),
          ])}
        />
      }
    >
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="week" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={40} unit=" km" />
        <Tooltip cursor={{ fill: "#f1f5f9" }} formatter={(value, name) => [`${String(value)} km`, name]} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: "#334155" }} />
        <Bar dataKey="planned" name="Planned" fill={PLANNED_COLOR} radius={[4, 4, 0, 0]} maxBarSize={24} />
        <Bar dataKey="actual" name="Actual" fill={ACTUAL_COLOR} radius={[4, 4, 0, 0]} maxBarSize={24} />
      </BarChart>
    </ChartCard>
  );
}
