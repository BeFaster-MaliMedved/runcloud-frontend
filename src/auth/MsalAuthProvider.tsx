import {
  type AccountInfo,
  InteractionRequiredAuthError,
  InteractionStatus,
} from "@azure/msal-browser";
import { useMsal } from "@azure/msal-react";
import { type ReactNode, useCallback, useMemo, useState } from "react";

import type { EntraConfig } from "../config";
import {
  AuthContext,
  type AuthContextValue,
  AuthenticationRequiredError,
  type AuthStatus,
} from "./AuthContext";
import { loginScopes } from "./msalConfig";

function describe(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected sign-in error.";
}

/** Adapts MSAL React (must be rendered inside <MsalProvider>) to the app's AuthContext. */
export function MsalAuthProvider({ entra, children }: { entra: EntraConfig; children: ReactNode }) {
  const { instance, accounts, inProgress } = useMsal();
  const [error, setError] = useState<string | null>(null);

  const account: AccountInfo | null = instance.getActiveAccount() ?? accounts[0] ?? null;
  const status: AuthStatus =
    inProgress === InteractionStatus.Startup || inProgress === InteractionStatus.HandleRedirect
      ? "loading"
      : account
        ? "authenticated"
        : "unauthenticated";

  const startRedirect = useCallback(
    async (prompt?: "create") => {
      setError(null);
      try {
        // Leaves the app: the Entra-hosted page collects the credentials (never this app).
        await instance.loginRedirect({
          scopes: loginScopes(entra),
          ...(prompt ? { prompt } : {}),
        });
      } catch (caught) {
        setError(describe(caught));
      }
    },
    [instance, entra],
  );

  const logout = useCallback(async () => {
    setError(null);
    try {
      await instance.logoutRedirect(account ? { account } : {});
    } catch (caught) {
      setError(describe(caught));
    }
  }, [instance, account]);

  const getAccessToken = useCallback(async () => {
    if (!account) {
      throw new AuthenticationRequiredError("You are not signed in.");
    }
    try {
      const result = await instance.acquireTokenSilent({ scopes: [entra.apiScope], account });
      return result.accessToken;
    } catch (caught) {
      if (caught instanceof InteractionRequiredAuthError) {
        // Refresh token expired or consent needed: go back through the sign-in page.
        await instance.acquireTokenRedirect({ scopes: [entra.apiScope], account });
        throw new AuthenticationRequiredError();
      }
      throw caught;
    }
  }, [instance, account, entra]);

  const value = useMemo<AuthContextValue>(
    () => ({
      mode: "entra",
      status,
      account: account ? { name: account.name ?? null, username: account.username || null } : null,
      error,
      login: () => startRedirect(),
      register: () => startRedirect("create"),
      logout,
      getAccessToken,
    }),
    [status, account, error, startRedirect, logout, getAccessToken],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
