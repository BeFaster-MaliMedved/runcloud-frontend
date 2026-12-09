import { createContext, useContext } from "react";

export type AuthStatus =
  /** MSAL is starting or processing a redirect back from the sign-in page. */
  | "loading"
  | "unauthenticated"
  | "authenticated"
  /** VITE_ENTRA_* settings are missing: sign-in cannot work in this build. */
  | "not-configured";

export interface AuthAccount {
  name: string | null;
  username: string | null;
}

/**
 * What the app needs from authentication. Components depend on this, never on MSAL directly,
 * so tests can provide a fake and the identity provider stays replaceable.
 */
export interface AuthContextValue {
  /** Which sign-in is active: Microsoft Entra, development (test identity provider), or none. */
  mode: "entra" | "dev" | "none";
  status: AuthStatus;
  account: AuthAccount | null;
  /** Last sign-in/sign-out failure, shown to the user. */
  error: string | null;
  login: () => Promise<void>;
  register: () => Promise<void>;
  logout: () => Promise<void>;
  /** An access token for the RunCloud API (silently renewed; may redirect to sign in again). */
  getAccessToken: () => Promise<string>;
  /** Development sign-in only: get a test token for `username`. */
  devSignIn?: (username: string, displayName: string) => Promise<void>;
}

export class AuthenticationRequiredError extends Error {
  constructor(message = "Your session has expired. Please sign in again.") {
    super(message);
    this.name = "AuthenticationRequiredError";
  }
}

const notConfigured = (): Promise<never> =>
  Promise.reject(new Error("Sign-in is not configured for this build."));

export const NOT_CONFIGURED_AUTH: AuthContextValue = {
  mode: "none",
  status: "not-configured",
  account: null,
  error: null,
  login: notConfigured,
  register: notConfigured,
  logout: notConfigured,
  getAccessToken: notConfigured,
};

export const AuthContext = createContext<AuthContextValue>(NOT_CONFIGURED_AUTH);

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
