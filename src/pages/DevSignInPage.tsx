import { type FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router";

import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/Button";
import { NotFoundPage } from "./NotFoundPage";

/** Development sign-in form (only in dev sign-in mode; see DevAuthProvider). */
export function DevSignInPage() {
  const { mode, status, devSignIn, error } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  if (mode !== "dev" || !devSignIn) {
    return <NotFoundPage />;
  }
  if (status === "authenticated") {
    return <Navigate to="/dashboard" replace />;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!username.trim()) {
      return;
    }
    setBusy(true);
    try {
      await devSignIn(username, name);
      void navigate("/dashboard");
    } catch {
      // the provider exposes the message as `error`
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-widest text-red-600">
        Development sign-in
      </p>
      <h1 className="mt-1 text-xl font-bold text-slate-900">Sign in as a test runner</h1>
      <p className="mt-2 text-sm text-slate-600">
        No password: the local test identity provider issues a token for any username. The same
        username always opens the same profile. This page does not exist with Microsoft Entra
        sign-in.
      </p>
      <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
        <label className="block text-sm">
          <span className="font-medium text-slate-900">Username</span>
          <input
            value={username}
            required
            maxLength={64}
            placeholder="ana"
            onChange={(event) => {
              setUsername(event.target.value);
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          <span className="font-medium text-slate-900">Display name (optional)</span>
          <input
            value={name}
            maxLength={100}
            placeholder="Ana Runner"
            onChange={(event) => {
              setName(event.target.value);
            }}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy || !username.trim()}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </div>
  );
}
