export function UpcomingPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-ember-500">Coming soon</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mx-auto mt-3 max-w-lg text-sm text-slate-600">{description}</p>
    </div>
  );
}
