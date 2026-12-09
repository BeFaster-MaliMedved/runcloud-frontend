import { useAuth } from "../auth/AuthContext";

export function DevBanner() {
  const { mode } = useAuth();
  if (mode === "dev") {
    return (
      <div role="note" className="bg-red-600 text-center text-sm text-white">
        <p className="mx-auto max-w-6xl px-4 py-2">
          <strong className="font-semibold">Development sign-in</strong> · tokens come from the
          local test identity provider, not Microsoft Entra. Local testing only.
        </p>
      </div>
    );
  }
  return (
    <div role="note" className="bg-ember-400/15 text-center text-sm text-orange-900">
      <p className="mx-auto max-w-6xl px-4 py-2">
        <strong className="font-semibold">Development build</strong> · Milestone 2: accounts,
        profile and availability. Training plans, activities and coaching come later.
      </p>
    </div>
  );
}
