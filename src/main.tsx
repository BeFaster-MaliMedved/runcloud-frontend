import "./index.css";

import type { PublicClientApplication } from "@azure/msal-browser";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { AppAuthProvider } from "./auth/AppAuthProvider";
import { createMsalInstance, trackActiveAccount } from "./auth/msalConfig";
import { config, isLocalPage } from "./config";

async function start(): Promise<void> {
  const container = document.getElementById("root");
  if (!container) {
    throw new Error("Root element #root not found");
  }

  let msal: PublicClientApplication | null = null;
  if (config.entra) {
    msal = createMsalInstance(config.entra);
    await msal.initialize();
    trackActiveAccount(msal);
  }

  createRoot(container).render(
    <StrictMode>
      <AppAuthProvider
        entra={config.entra}
        instance={msal}
        devAuthUrl={isLocalPage(window.location.hostname) ? config.devAuthUrl : null}
      >
        <App />
      </AppAuthProvider>
    </StrictMode>,
  );
}

void start();
