import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts.css";
import { registerSW } from "virtual:pwa-register";
import { reloadForNewVersion } from "./utils/lazyPage";
import { validateBankSkinsConfig } from "./components/accounts/bankSkins";

const BOOT_HANG_TIMEOUT_MS = 12000;

function isStandalonePwa() {
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

async function resetPwaStateAndReload() {
  try {
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    }

    if ("caches" in window) {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
    }
  } catch (error) {
    console.error("Failed to reset PWA state", error);
  } finally {
    window.location.reload();
  }
}

function renderBootstrapError(options?: { allowCacheReset?: boolean }) {
  const bootstrapElement = document.getElementById("app-bootstrap");
  if (!bootstrapElement) return;

  bootstrapElement.classList.remove("is-hidden");
  bootstrapElement.innerHTML = `
    <div class="bootstrap-card" role="alert">
      <img src="/hasyk/pomylka.svg" alt="" width="170" height="189" />
      <h1>Застосунок не запустився</h1>
      <p>Перевірте зʼєднання й спробуйте ще раз.${options?.allowCacheReset ? " Якщо не допоможе, очистіть кеш: дані на сервері залишаться." : ""}</p>
      <button type="button" id="bootstrap-retry">Перезапустити</button>
      ${options?.allowCacheReset ? '<button type="button" id="bootstrap-reset">Очистити кеш</button>' : ""}
    </div>
  `;

  document.getElementById("bootstrap-retry")?.addEventListener("click", () => {
    window.location.reload();
  });

  document.getElementById("bootstrap-reset")?.addEventListener("click", () => {
    void resetPwaStateAndReload();
  });
}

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
const bootHangTimer = window.setTimeout(() => {
  renderBootstrapError({ allowCacheReset: isStandalonePwa() });
}, BOOT_HANG_TIMEOUT_MS);

window.addEventListener(
  "app:ready",
  () => {
    window.clearTimeout(bootHangTimer);
  },
  { once: true },
);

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
    window.clearTimeout(bootHangTimer);
    console.error("Application bootstrap failed", error);
    if (reloadForNewVersion()) return;
    renderBootstrapError({ allowCacheReset: isStandalonePwa() });
  });
