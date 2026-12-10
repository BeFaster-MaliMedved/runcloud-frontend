import { Link, Navigate } from "react-router";

import { useAuth } from "../auth/AuthContext";
import { ErrorMessage, LoadingState } from "../components/Feedback";
import { WEEKDAYS } from "../domain/users";
import { useAsync } from "../hooks/useAsync";
import { useUsersApi } from "../hooks/useUsersApi";

export function DashboardPage() {
  const api = useUsersApi();
  const { account } = useAuth();
  const state = useAsync(
    () => Promise.all([api.getProfile(), api.getPreferences(), api.listUnavailability()]),
    [api],
  );

  if (state.loading) {
    return <LoadingState label="Loading your profile…" />;
  }
  if (state.error || !state.data) {
    return <ErrorMessage error={state.error} onRetry={state.reload} />;
  }
  const [profile, preferences, periods] = state.data;
  if (!profile.onboarding_completed) {
    return <Navigate to="/onboarding" replace />;
  }

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = periods.filter((period) => period.end_date >= today);
  const days = WEEKDAYS.filter((day) => preferences.training_days.includes(day.value));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-slate-900">
        Welcome, {profile.display_name ?? account?.name ?? "runner"}
      </h1>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">Your training week</h2>
          {days.length > 0 ? (
            <p className="mt-2 text-sm text-slate-600">
              {days.map((day) => day.long).join(", ")}
              {preferences.long_run_day !== null &&
                ` · long run on ${WEEKDAYS[preferences.long_run_day - 1]?.long ?? ""}`}
            </p>
          ) : (
            <p className="mt-2 text-sm text-slate-600">No training days chosen yet.</p>
          )}
          <Link to="/settings" className="mt-4 inline-block text-sm font-medium text-pine-800 underline">
            Edit preferences
          </Link>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-slate-900">Upcoming unavailability</h2>
          {upcoming.length > 0 ? (
            <ul className="mt-2 space-y-1 text-sm text-slate-600">
              {upcoming.slice(0, 3).map((period) => (
                <li key={period.id}>
                  {period.start_date} → {period.end_date}
                  {period.reason && ` · ${period.reason}`}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-slate-600">Nothing planned.</p>
          )}
          <Link to="/availability" className="mt-4 inline-block text-sm font-medium text-pine-800 underline">
            Manage availability
          </Link>
        </section>
      </div>

      <section className="rounded-2xl border border-dashed border-slate-300 p-6 text-sm text-slate-600">
        Your <Link to="/plan" className="font-medium text-pine-800 underline">training plan</Link>,{" "}
        <Link to="/activities" className="font-medium text-pine-800 underline">activities</Link> and{" "}
        <Link to="/coach" className="font-medium text-pine-800 underline">AI Coach</Link> are ready. Progress
        analytics follow in a later release.
      </section>
    </div>
  );
}
