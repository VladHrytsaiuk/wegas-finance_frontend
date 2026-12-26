import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts.css";
import { registerSW } from "virtual:pwa-register";
import { reloadForNewVersion } from "./utils/lazyPage";
import { validateBankSkinsConfig } from "./components/accounts/bankSkins";

if (import.meta.env.DEV && "serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => {
      registration.unregister().catch(() => undefined);
    });
  });

  const bankSkinIssues = validateBankSkinsConfig();
  if (bankSkinIssues.length > 0) {
    console.error("BANK_SKINS validation failed:\n" + bankSkinIssues.join("\n"));
  }
} else {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateSW(true);
    },
  });
}

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element not found");
}

const root = createRoot(rootElement);
Promise.all([
  import("./i18n.ts").then(({ i18nReady }) => i18nReady),
  import("./App.tsx").then(async (module) => {
    await module.prepareApp();
    return module.default;
  }),
])
  .then(([, App]) => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  })
  .catch((error) => {
    console.error("Application bootstrap failed", error);
    if (reloadForNewVersion()) return;
    // Далі діє запобіжник зі сторінки (index.html): відновити копію або пояснити, що сталося.
    window.dispatchEvent(new Event("app:failed"));
  });
