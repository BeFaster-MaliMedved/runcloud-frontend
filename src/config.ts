const DEFAULT_API_BASE_URL = "http://localhost:8000";

export interface EntraConfig {
  /** Application (client) ID of the "RunCloud Web" SPA registration. Public, not a secret. */
  clientId: string;
  /** https://<tenant-subdomain>.ciamlogin.com/ */
  authority: string;
  /** Delegated scope of the RunCloud API, e.g. api://<api-client-id>/RunCloud.Access */
  apiScope: string;
}

export function readEntraConfig(env: ImportMetaEnv): EntraConfig | null {
  const clientId = env.VITE_ENTRA_CLIENT_ID?.trim() ?? "";
  const authority = env.VITE_ENTRA_AUTHORITY?.trim() ?? "";
  const apiScope = env.VITE_ENTRA_API_SCOPE?.trim() ?? "";
  if (!clientId || !authority || !apiScope) {
    return null;
  }
  return { clientId, authority, apiScope };
}

/** Runtime configuration, resolved at build time from VITE_* environment variables. */
export const config = {
  /** All backend calls go through the Kong gateway at this URL. */
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, ""),
  /** null when Microsoft Entra External ID is not configured: sign-in is then unavailable. */
  entra: readEntraConfig(import.meta.env),
} as const;
