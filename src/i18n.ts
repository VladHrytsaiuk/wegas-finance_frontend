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

/** Виконується, коли тексти потрібної мови вже на місці. */
export const i18nReady = i18n
  .use(otherLanguages)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { uk },
    partialBundledLanguages: true,
    load: "languageOnly",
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
