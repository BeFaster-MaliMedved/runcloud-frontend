import { type ReactNode, useCallback, useMemo, useRef, useState } from "react";

import { AuthContext, type AuthContextValue, AuthenticationRequiredError } from "./AuthContext";

/**
 * DEVELOPMENT-ONLY sign-in: gets signed tokens from the local test identity provider
 * (runcloud-infrastructure, `make up-devauth`). The services accept those tokens only when they
 * run with APP_ENV=test, so this mode cannot grant access to a normally configured backend.
 */

const STORAGE_KEY = "runcloud.devAuth";
const RENEW_BEFORE_MS = 60_000;

interface DevSession {
  username: string;
  name: string;
  token: string;
  expiresAt: number;
}

function loadSession(): DevSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as DevSession) : null;
  } catch {
    return null;
  }
}

async function requestToken(devAuthUrl: string, username: string, name: string): Promise<DevSession> {
  let response: Response;
  try {
    response = await fetch(`${devAuthUrl}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, expires_in: 3600, claims: { name } }),
    });
  } catch {
    throw new Error(
      `Cannot reach the development identity provider at ${devAuthUrl}. Is the stack running with 'make up-devauth'?`,
    );
  }
  if (!response.ok) {
    throw new Error(`Development identity provider answered HTTP ${String(response.status)}.`);
  }
  const body = (await response.json()) as { access_token: string };
  return { username, name, token: body.access_token, expiresAt: Date.now() + 3600 * 1000 };
}

export function DevAuthProvider({
  devAuthUrl,
  children,
  redirect = (url: string) => {
    window.location.assign(url);
  },
}: {
  devAuthUrl: string;
  children: ReactNode;
  /** Full-page navigation (injectable for tests). */
  redirect?: (url: string) => void;
}) {
  const [session, setSession] = useState<DevSession | null>(loadSession);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef(session);

  const store = useCallback((next: DevSession | null) => {
    sessionRef.current = next;
    setSession(next);
    if (next) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const devSignIn = useCallback(
    async (username: string, name: string) => {
      setError(null);
      try {
        store(await requestToken(devAuthUrl, username.trim(), name.trim() || username.trim()));
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Sign-in failed.");
        throw caught;
      }
    },
    [devAuthUrl, store],
  );

  const getAccessToken = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) {
      throw new AuthenticationRequiredError("You are not signed in.");
    }
    if (current.expiresAt - Date.now() > RENEW_BEFORE_MS) {
      return current.token;
    }
    const renewed = await requestToken(devAuthUrl, current.username, current.name);
    store(renewed);
    return renewed.token;
  }, [devAuthUrl, store]);

  const value = useMemo<AuthContextValue>(
    () => ({
      mode: "dev",
      status: session ? "authenticated" : "unauthenticated",
      account: session ? { name: session.name, username: session.username } : null,
      error,
      login: () => {
        redirect("/dev-sign-in");
        return Promise.resolve();
      },
      register: () => {
        redirect("/dev-sign-in");
        return Promise.resolve();
      },
      logout: () => {
        store(null);
        redirect("/");
        return Promise.resolve();
      },
      getAccessToken,
      devSignIn,
    }),
    [session, error, redirect, store, getAccessToken, devSignIn],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
