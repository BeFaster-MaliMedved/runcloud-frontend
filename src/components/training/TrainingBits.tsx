import type { ReactNode } from "react";

import { type Issue, type WorkoutType, workoutTypeLabel, workoutTypeStyle } from "../../domain/training";

/** Validation warnings / errors returned by the service (dry runs, drafts, jobs). */
export function IssueList({ issues, title }: { issues: Issue[]; title?: string }) {
  if (issues.length === 0) {
    return null;
  }
  const errors = issues.some((issue) => issue.severity === "error");
  return (
    <div
      role={errors ? "alert" : "status"}
      className={`rounded-lg border px-4 py-3 text-sm ${
        errors ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-900"
      }`}
    >
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <ul className="list-inside list-disc space-y-0.5">
        {issues.map((issue, index) => (
          <li key={`${issue.code}-${String(index)}`}>
            {issue.date && <span className="font-medium">{issue.date}: </span>}
            {issue.message}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TypeBadge({ type }: { type: WorkoutType }) {
  return (
    <span className={`rounded border px-1.5 py-0.5 text-xs font-medium ${workoutTypeStyle(type)}`}>
      {workoutTypeLabel(type)}
    </span>
  );
}

/** A confirmation step shown in place (no modal): the action only runs after "confirm". */
export function ConfirmBox({
  children,
  confirmLabel,
  onConfirm,
  onCancel,
  busy = false,
}: {
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  return (
    <div role="alertdialog" className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
      <div>{children}</div>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="rounded-lg bg-ember-500 px-3 py-1.5 font-semibold text-white hover:bg-ember-400 disabled:opacity-60"
        >
          {confirmLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-800"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
