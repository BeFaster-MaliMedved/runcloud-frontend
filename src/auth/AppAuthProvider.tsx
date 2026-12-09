import type { PublicClientApplication } from "@azure/msal-browser";
import { MsalProvider } from "@azure/msal-react";
import type { ReactNode } from "react";

import type { EntraConfig } from "../config";
import { AuthContext, NOT_CONFIGURED_AUTH } from "./AuthContext";
import { DevAuthProvider } from "./DevAuthProvider";
import { MsalAuthProvider } from "./MsalAuthProvider";

export function AppAuthProvider({
  entra,
  instance,
  devAuthUrl = null,
  children,
}: {
  entra: EntraConfig | null;
  instance: PublicClientApplication | null;
  /** Development sign-in; used only when Entra is not configured. */
  devAuthUrl?: string | null;
  children: ReactNode;
}) {
  if ((!entra || !instance) && devAuthUrl) {
    return <DevAuthProvider devAuthUrl={devAuthUrl}>{children}</DevAuthProvider>;
  }
  if (!entra || !instance) {
    return <AuthContext value={NOT_CONFIGURED_AUTH}>{children}</AuthContext>;
  }
  return (
    <MsalProvider instance={instance}>
      <MsalAuthProvider entra={entra}>{children}</MsalAuthProvider>
    </MsalProvider>
  );
}
