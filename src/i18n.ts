import i18n, { type BackendModule, type ResourceKey } from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import uk from "./locales/uk";

// Українська є завжди: вона ж запасна для ключів без перекладу. Англійську
// довантажуємо, лише коли її вибрали.
const otherLanguages: BackendModule = {
  type: "backend",
  init: () => undefined,
  read(language, namespace, done) {
    if (language !== "en") {
      done(null, {});
      return;
    }
    import("./locales/en").then(
      ({ default: en }) => done(null, (en as Record<string, ResourceKey>)[namespace] ?? {}),
      (error) => done(error as Error, false),
    );
  },
};

/**
 * Перемикач мови вимкнено (Vlad, 2026-12-26): більшість нових екранів англійською не
 * перекладено. true повертає перемикачі й мову з налаштувань акаунта.
 */
export const ENGLISH_ENABLED = false;

export const allowedLanguage = (language?: string) => (ENGLISH_ENABLED && language?.split("-")[0]) || "uk";

/** Виконується, коли тексти потрібної мови вже на місці. */
export const i18nReady = i18n
  .use(otherLanguages)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { uk },
    partialBundledLanguages: true,
    load: "languageOnly",
    lng: ENGLISH_ENABLED ? undefined : "uk",
    fallbackLng: "uk",
    defaultNS: "common",
    ns: Object.keys(uk),
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
      lookupLocalStorage: "i18nextLng",
    },
  });

export default i18n;
