import {
  BrowserCacheLocation,
  EventType,
  type Configuration,
  PublicClientApplication,
} from "@azure/msal-browser";

import type { EntraConfig } from "../config";

/**
 * MSAL configuration for Microsoft Entra External ID (Authorization Code Flow with PKCE; the
 * SPA is a public client, so there is no client secret). Tokens are cached in sessionStorage:
 * they do not outlive the browser tab session and are not shared across tabs.
 */
export function createMsalConfiguration(entra: EntraConfig, origin: string): Configuration {
  return {
    auth: {
      clientId: entra.clientId,
      authority: entra.authority,
      redirectUri: `${origin}/`,
      postLogoutRedirectUri: `${origin}/`,
    },
    cache: {
      cacheLocation: BrowserCacheLocation.SessionStorage,
    },
  };
}

/** Scopes for sign-in: OpenID Connect basics plus consent to the RunCloud API scope. */
export function loginScopes(entra: EntraConfig): string[] {
  return ["openid", "profile", "offline_access", entra.apiScope];
}

export function createMsalInstance(entra: EntraConfig): PublicClientApplication {
  return new PublicClientApplication(createMsalConfiguration(entra, window.location.origin));
}

/** Keeps the signed-in account as MSAL's active account (used for silent token requests). */
export function trackActiveAccount(instance: PublicClientApplication): void {
  instance.addEventCallback((event) => {
    if (event.eventType === EventType.LOGIN_SUCCESS && event.payload && "account" in event.payload) {
      instance.setActiveAccount(event.payload.account);
    }
  });
}
