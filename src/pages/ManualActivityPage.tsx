import { useState } from "react";
import { useNavigate } from "react-router";

import { ManualActivityForm } from "../components/ManualActivityForm";
import { localNow, toManualInput } from "../domain/activities";
import { useActivitiesApi } from "../hooks/useActivitiesApi";

export function ManualActivityPage() {
  const api = useActivitiesApi();
  const navigate = useNavigate();
  // Default to "now": a run cannot start in the future (the API rejects it too).
  const [now] = useState(localNow);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Add a run</h1>
        <p className="mt-2 text-sm text-slate-600">
          For runs recorded without Garmin. Manual runs can be edited or deleted
          later.
        </p>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <ManualActivityForm
          initial={{
            local_date: now.date,
            start_time: now.time,
            distance_km: "",
            duration: "",
            name: "",
            average_heart_rate: "",
          }}
          submitLabel="Save run"
          onCancel={() => void navigate("/activities")}
          onSubmit={async (draft) => {
            const created = await api.createManual(toManualInput(draft));
            await navigate(`/activities/${created.id}`);
          }}
        />
      </section>
    </div>
  );
}
