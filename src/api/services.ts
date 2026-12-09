import type { BackendService } from "../types/health";

/** The five RunCloud microservices as exposed by the Kong gateway. */
export const BACKEND_SERVICES: readonly BackendService[] = [
  { id: "users", name: "User Service", prefix: "/api/users" },
  { id: "activities", name: "Activity Service", prefix: "/api/activities" },
  { id: "training", name: "Training Plan Service", prefix: "/api/training" },
  { id: "coach", name: "AI Coach Service", prefix: "/api/coach" },
  { id: "progress", name: "Progress Service", prefix: "/api/progress" },
];
