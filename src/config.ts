const DEFAULT_API_BASE_URL = "http://localhost:8000";

/** Runtime configuration, resolved at build time from VITE_* environment variables. */
export const config = {
  /** All backend calls go through the Kong gateway at this URL. */
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, ""),
} as const;
