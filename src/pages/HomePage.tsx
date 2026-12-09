import { BackendStatus } from "../components/BackendStatus";

export function HomePage() {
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
      </section>

      <BackendStatus />
    </div>
  );
}
