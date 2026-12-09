import { Outlet } from "react-router";

import { Button } from "../components/Button";
import { LoadingState } from "../components/Feedback";
import { useAuth } from "./AuthContext";

export function NotConfiguredNotice() {
  return (
    <div role="alert" className="mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 p-6">
      <h1 className="text-lg font-semibold text-amber-900">Sign-in is not configured</h1>
      <p className="mt-2 text-sm text-amber-900">
        This build has no Microsoft Entra External ID settings. Set{" "}
        <code>VITE_ENTRA_CLIENT_ID</code>, <code>VITE_ENTRA_AUTHORITY</code> and{" "}
        <code>VITE_ENTRA_API_SCOPE</code> (see the README) and rebuild the frontend.
      </p>
    </div>
  );
}

/** Renders child routes only for signed-in users. */
export function ProtectedRoute() {
  const { status, login, register, error } = useAuth();

  if (status === "loading") {
    return <LoadingState label="Signing you in…" />;
  }
  if (status === "not-configured") {
    return <NotConfiguredNotice />;
  }
  if (status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Sign in to continue</h1>
        <p className="mt-2 text-sm text-slate-600">
          This page is only available to signed-in RunCloud runners.
        </p>
        {error && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-center gap-3">
          <Button onClick={() => void login()}>Sign in</Button>
          <Button variant="secondary" onClick={() => void register()}>
            Create account
          </Button>
        </div>
      </div>
    );
  }
  return <Outlet />;
}
