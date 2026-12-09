/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Kong API gateway, e.g. http://localhost:8000 */
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_ENTRA_CLIENT_ID?: string;
  readonly VITE_ENTRA_AUTHORITY?: string;
  readonly VITE_ENTRA_API_SCOPE?: string;
  readonly VITE_DEV_AUTH_URL?: string;
}
