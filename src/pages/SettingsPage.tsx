import { type FormEvent, useState } from "react";

import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/Button";
import { ErrorMessage, LoadingState, SuccessMessage } from "../components/Feedback";
import { PreferencesForm } from "../components/PreferencesForm";
import { useAsync } from "../hooks/useAsync";
import { useUsersApi } from "../hooks/useUsersApi";

export function SettingsPage() {
  const api = useUsersApi();
  const { account, logout } = useAuth();
  const state = useAsync(() => Promise.all([api.getProfile(), api.getPreferences()]), [api]);
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (state.loading) {
    return <LoadingState />;
  }
  if (state.error || !state.data) {
    return <ErrorMessage error={state.error} onRetry={state.reload} />;
  }
  const [profile, preferences] = state.data;
  const name = displayName ?? profile.display_name ?? "";

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setProfileError(null);
    setNotice(null);
    try {
      const updated = await api.updateProfile({ display_name: name });
      state.setData([updated, preferences]);
      setNotice("Profile saved.");
    } catch (caught) {
      setProfileError(caught);
    }
  };

  return (
    <div className="max-w-3xl space-y-8">
      <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
      {notice && <SuccessMessage>{notice}</SuccessMessage>}

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Profile</h2>
        <form onSubmit={(event) => void saveProfile(event)} className="mt-4 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-slate-900">Display name</span>
            <input
              value={name}
              maxLength={100}
              required
              onChange={(event) => {
                setDisplayName(event.target.value);
              }}
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <p className="text-sm text-slate-600">
            Signed in as <strong>{profile.email ?? account?.username ?? "unknown"}</strong>. Your
            email and password are managed by Microsoft Entra External ID.
          </p>
          <ErrorMessage error={profileError} />
          <Button type="submit">Save profile</Button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="mb-4 font-semibold text-slate-900">Running preferences</h2>
        <PreferencesForm
          initial={preferences}
          submitLabel="Save preferences"
          onSubmit={async (prefs) => {
            setNotice(null);
            const saved = await api.putPreferences(prefs);
            state.setData([profile, saved]);
            setNotice("Preferences saved.");
          }}
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Session</h2>
        <Button variant="danger" className="mt-4" onClick={() => void logout()}>
          Sign out
        </Button>
      </section>
    </div>
  );
}
