import { Navigate } from "react-router";

import { useAuth } from "../auth/AuthContext";
import { BackendStatus } from "../components/BackendStatus";
import { Button } from "../components/Button";

export function LandingPage() {
  const { status, login, register, error } = useAuth();

  if (status === "authenticated") {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-gradient-to-br from-pine-900 to-pine-800 px-6 py-10 text-white sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-ember-400">
          AI running coach
        </p>
        <h1 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
          Training plans that adapt to how you actually run.
        </h1>
        <p className="mt-4 max-w-2xl text-mint-100">
          RunCloud combines your running history, race goals and availability into a personalised
          plan, and an AI coach that helps you adjust it as life happens.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {status === "unauthenticated" && (
            <>
              <Button onClick={() => void register()}>Create a free account</Button>
              <Button
                variant="ghost"
                className="border border-white/40 text-white hover:bg-white/10"
                onClick={() => void login()}
              >
                Sign in
              </Button>
            </>
          )}
          {status === "loading" && <p className="text-sm text-mint-100">Checking your session…</p>}
          {status === "not-configured" && (
            <p className="text-sm text-mint-100">
              Sign-in is not configured in this build (see the README).
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-4 text-sm text-red-200">
            {error}
          </p>
        )}
      </section>

      <BackendStatus />
    </div>
  );
}
