import { describe, expect, it } from "vitest";

import { readEntraConfig } from "../config";
import { createMsalConfiguration, loginScopes } from "./msalConfig";

const ENTRA = {
  clientId: "spa-client-id",
  authority: "https://example.ciamlogin.com/",
  apiScope: "api://api-client-id/RunCloud.Access",
};

describe("MSAL configuration", () => {
  it("uses the External ID authority, redirect URIs on this origin and sessionStorage", () => {
    const configuration = createMsalConfiguration(ENTRA, "http://localhost:3000");

    expect(configuration.auth).toEqual({
      clientId: "spa-client-id",
      authority: "https://example.ciamlogin.com/",
      redirectUri: "http://localhost:3000/",
      postLogoutRedirectUri: "http://localhost:3000/",
    });
    expect(configuration.cache?.cacheLocation).toBe("sessionStorage");
  });

  it("requests the API scope at sign-in", () => {
    expect(loginScopes(ENTRA)).toContain("api://api-client-id/RunCloud.Access");
  });

  it("treats missing settings as not configured", () => {
    expect(readEntraConfig({ VITE_ENTRA_CLIENT_ID: "x" } as ImportMetaEnv)).toBeNull();
    expect(
      readEntraConfig({
        VITE_ENTRA_CLIENT_ID: " id ",
        VITE_ENTRA_AUTHORITY: "https://a.ciamlogin.com/",
        VITE_ENTRA_API_SCOPE: "api://b/RunCloud.Access",
      } as ImportMetaEnv),
    ).toEqual({
      clientId: "id",
      authority: "https://a.ciamlogin.com/",
      apiScope: "api://b/RunCloud.Access",
    });
  });
});
