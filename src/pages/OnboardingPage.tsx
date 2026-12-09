import { useState } from "react";
import { useNavigate } from "react-router";

import { Button } from "../components/Button";
import { ErrorMessage, LoadingState } from "../components/Feedback";
import { PreferencesForm } from "../components/PreferencesForm";
import { useAsync } from "../hooks/useAsync";
import { useUsersApi } from "../hooks/useUsersApi";

export function OnboardingPage() {
  const api = useUsersApi();
  const navigate = useNavigate();
  const state = useAsync(() => Promise.all([api.getProfile(), api.getPreferences()]), [api]);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [skipError, setSkipError] = useState<unknown>(null);

  if (state.loading) {
    return <LoadingState />;
  }
  if (state.error || !state.data) {
    return <ErrorMessage error={state.error} onRetry={state.reload} />;
  }
  const [profile, preferences] = state.data;
  const name = displayName ?? profile.display_name ?? "";

  const skip = async () => {
    setSkipError(null);
    try {
      await api.updateProfile({ onboarding_completed: true });
      void navigate("/dashboard");
    } catch (caught) {
      setSkipError(caught);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-ember-500">Welcome</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Tell us how you like to run</h1>
        <p className="mt-2 text-sm text-slate-600">
          Everything here is optional and can be changed later in Settings.
        </p>
      </div>
      <ErrorMessage error={skipError} />
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <PreferencesForm
          initial={preferences}
          submitLabel="Save and continue"
          onSubmit={async (prefs) => {
            await api.putPreferences(prefs);
            await api.updateProfile({
              ...(name.trim() ? { display_name: name.trim() } : {}),
              onboarding_completed: true,
            });
            void navigate("/dashboard");
          }}
          secondaryAction={
            <Button variant="ghost" onClick={() => void skip()}>
              Skip for now
            </Button>
          }
        >
          <label className="block text-sm">
            <span className="font-semibold text-slate-900">What should we call you?</span>
            <input
              value={name}
              maxLength={100}
              onChange={(event) => {
                setDisplayName(event.target.value);
              }}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
        </PreferencesForm>
      </div>
    </div>
  );
}
