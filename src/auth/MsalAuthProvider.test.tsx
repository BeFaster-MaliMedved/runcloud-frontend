import { InteractionRequiredAuthError, InteractionStatus } from "@azure/msal-browser";
import { useMsal } from "@azure/msal-react";
import { act, render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { type AuthContextValue, AuthenticationRequiredError, useAuth } from "./AuthContext";
import { MsalAuthProvider } from "./MsalAuthProvider";

vi.mock("@azure/msal-react", () => ({ useMsal: vi.fn() }));

const ENTRA = {
  clientId: "spa-client-id",
  authority: "https://example.ciamlogin.com/",
  apiScope: "api://api-client-id/RunCloud.Access",
};
const ACCOUNT = { homeAccountId: "h", username: "ana@example.com", name: "Ana" };

function fakeMsal(inProgress: InteractionStatus, accounts: unknown[]) {
  const instance = {
    getActiveAccount: vi.fn(() => null),
    loginRedirect: vi.fn(() => Promise.resolve()),
    logoutRedirect: vi.fn(() => Promise.resolve()),
    acquireTokenSilent: vi.fn(() => Promise.resolve({ accessToken: "access-token-123" })),
    acquireTokenRedirect: vi.fn(() => Promise.resolve()),
  };
  vi.mocked(useMsal).mockReturnValue({ instance, accounts, inProgress } as never);
  return instance;
}

function renderProvider(): { current: AuthContextValue } {
  const captured = {} as { current: AuthContextValue };
  function Probe() {
    captured.current = useAuth();
    return null;
  }
  render(
    <MsalAuthProvider entra={ENTRA}>
      <Probe />
    </MsalAuthProvider>,
  );
  return captured;
}

describe("MsalAuthProvider", () => {
  beforeEach(() => {
    vi.mocked(useMsal).mockReset();
  });

  it("reports loading while MSAL processes the redirect", () => {
    fakeMsal(InteractionStatus.HandleRedirect, []);

    expect(renderProvider().current.status).toBe("loading");
  });

  it("reports unauthenticated without an account", () => {
    fakeMsal(InteractionStatus.None, []);

    const auth = renderProvider().current;

    expect(auth.status).toBe("unauthenticated");
    expect(auth.account).toBeNull();
  });

  it("reports the signed-in account", () => {
    fakeMsal(InteractionStatus.None, [ACCOUNT]);

    const auth = renderProvider().current;

    expect(auth.status).toBe("authenticated");
    expect(auth.account).toEqual({ name: "Ana", username: "ana@example.com" });
  });

  it("signs in with a redirect requesting the API scope (no password handled by the app)", async () => {
    const msal = fakeMsal(InteractionStatus.None, []);

    const auth = renderProvider();
    await act(() => auth.current.login());

    expect(msal.loginRedirect).toHaveBeenCalledWith({
      scopes: ["openid", "profile", "offline_access", ENTRA.apiScope],
    });
  });

  it("starts sign-up with prompt=create", async () => {
    const msal = fakeMsal(InteractionStatus.None, []);

    const auth = renderProvider();
    await act(() => auth.current.register());

    expect(msal.loginRedirect).toHaveBeenCalledWith(expect.objectContaining({ prompt: "create" }));
  });

  it("signs out with a redirect for the current account", async () => {
    const msal = fakeMsal(InteractionStatus.None, [ACCOUNT]);

    const auth = renderProvider();
    await act(() => auth.current.logout());

    expect(msal.logoutRedirect).toHaveBeenCalledWith({ account: ACCOUNT });
  });

  it("acquires API access tokens silently", async () => {
    const msal = fakeMsal(InteractionStatus.None, [ACCOUNT]);

    await expect(renderProvider().current.getAccessToken()).resolves.toBe("access-token-123");
    expect(msal.acquireTokenSilent).toHaveBeenCalledWith({
      scopes: [ENTRA.apiScope],
      account: ACCOUNT,
    });
  });

  it("falls back to an interactive redirect when the session has expired", async () => {
    const msal = fakeMsal(InteractionStatus.None, [ACCOUNT]);
    msal.acquireTokenSilent.mockRejectedValue(new InteractionRequiredAuthError("login_required", "test-correlation-id"));

    await expect(renderProvider().current.getAccessToken()).rejects.toBeInstanceOf(
      AuthenticationRequiredError,
    );
    expect(msal.acquireTokenRedirect).toHaveBeenCalledWith({
      scopes: [ENTRA.apiScope],
      account: ACCOUNT,
    });
  });

  it("refuses to get a token when nobody is signed in", async () => {
    fakeMsal(InteractionStatus.None, []);

    await expect(renderProvider().current.getAccessToken()).rejects.toBeInstanceOf(
      AuthenticationRequiredError,
    );
  });

  it("shows sign-in failures to the user", async () => {
    const msal = fakeMsal(InteractionStatus.None, []);
    msal.loginRedirect.mockRejectedValue(new Error("popup_window_error"));
    const auth = renderProvider();

    await act(() => auth.current.login());

    expect(auth.current.error).toBe("popup_window_error");
  });
});
