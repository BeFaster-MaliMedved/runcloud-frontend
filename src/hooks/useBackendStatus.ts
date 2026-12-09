import { useCallback, useEffect, useState } from "react";

import { checkServiceHealth } from "../api/health";
import { BACKEND_SERVICES } from "../api/services";
import type { BackendService, ServiceHealth } from "../types/health";

export interface BackendStatus {
  results: ServiceHealth[] | null;
  checking: boolean;
  checkedAt: Date | null;
  refresh: () => void;
}

export function useBackendStatus(
  services: readonly BackendService[] = BACKEND_SERVICES,
): BackendStatus {
  const [results, setResults] = useState<ServiceHealth[] | null>(null);
  const [checking, setChecking] = useState(true);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void Promise.all(services.map((service) => checkServiceHealth(service))).then((health) => {
      if (!cancelled) {
        setResults(health);
        setCheckedAt(new Date());
        setChecking(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [services, round]);

  const refresh = useCallback(() => {
    setChecking(true);
    setRound((value) => value + 1);
  }, []);

  return { results, checking, checkedAt, refresh };
}
