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

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/**
 * URL of the local test identity provider for DEVELOPMENT sign-in, or null. Accepted only when
 * it points at localhost, so a build can never be pointed at a remote token issuer this way.
 */
export function readDevAuthUrl(env: ImportMetaEnv): string | null {
  const raw = env.VITE_DEV_AUTH_URL?.trim();
  if (!raw) {
    return null;
  }
  try {
    const url = new URL(raw);
    return url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname) ? raw.replace(/\/+$/, "") : null;
  } catch {
    return null;
  }
}

/** True when the page itself is opened on this machine (dev sign-in is refused otherwise). */
export function isLocalPage(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname);
}

/** Runtime configuration, resolved at build time from VITE_* environment variables. */
export const config = {
  /** All backend calls go through the Kong gateway at this URL. */
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).replace(/\/+$/, ""),
  /** null when Microsoft Entra External ID is not configured: sign-in is then unavailable. */
  entra: readEntraConfig(import.meta.env),
  /** Development sign-in (test identity provider); ignored when Entra is configured. */
  devAuthUrl: readDevAuthUrl(import.meta.env),
} as const;
