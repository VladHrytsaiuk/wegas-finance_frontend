import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { AxiosError } from "axios";
import i18n, { allowedLanguage } from "../i18n";
import { settingsService, type AppSettings, type MenuLayout } from "../services/apiSettings";
import { readSnapshot, writeSnapshot } from "../utils/snapshot";
import { useTheme } from "./ThemeContext";

interface ErrorResponse {
  error?: string;
}

interface SettingsContextType {
  currency: string;
  language: string;
  theme: string;
  requireReceiptReview: boolean;
  menu: MenuLayout | undefined;
  isLoading: boolean;
  updateSettings: (newSettings: Partial<AppSettings>) => Promise<void>;
  /** Після входу: налаштування належать акаунту, а не пристрою. */
  reloadSettings: () => Promise<void>;
}

const SNAPSHOT = "settings";

const SettingsContext = createContext<SettingsContextType | undefined>(
  undefined,
);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { setTheme } = useTheme();
  const token = localStorage.getItem("token");

  // Поки сервер не відповів: останні відомі налаштування, а без них типові.
  const [settings, setSettingsState] = useState<AppSettings>(() => ({
    base_currency: "UAH",
    theme: "light",
    require_receipt_review: true,
    ...readSnapshot<AppSettings>(SNAPSHOT),
    language: allowedLanguage(i18n.resolvedLanguage || i18n.language),
  }));
  const [isLoading, setIsLoading] = useState(true);

  const reloadSettings = useCallback(async () => {
    try {
      const data = await settingsService.getSettings();
      const language = allowedLanguage(data.language);

      setSettingsState({ ...data, language });
      if (language !== i18n.language) void i18n.changeLanguage(language);
      if (data.theme) setTheme(data.theme as "light" | "dark");
      writeSnapshot(SNAPSHOT, { ...data, language });
    } catch (error) {
      // 401 — ще не ввійшли: лишаються типові налаштування.
      if ((error as AxiosError<ErrorResponse>).response?.status !== 401) {
        console.error("Failed to load settings:", error);
      }
    } finally {
      setIsLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    if (token) void reloadSettings();
    else setIsLoading(false);
  }, [token, reloadSettings]);

  // Функція збереження
  const updateSettings = useCallback(
    async (newData: Partial<AppSettings>) => {
      const previousSettings = settings;
      const updated = { ...settings, ...newData };

      setSettingsState(updated);

      if (newData.language && newData.language !== i18n.language) {
        await i18n.changeLanguage(newData.language);
      }

      if (newData.theme) {
        setTheme(newData.theme as "light" | "dark");
      }

      try {
        // Лише змінене: решту на іншому пристрої могли вже змінити. Мова — завжди:
        // в акаунті могла лишитися та, яку застосунок уже не показує.
        await settingsService.saveSettings({ ...newData, language: updated.language });
        writeSnapshot(SNAPSHOT, updated);
      } catch (error) {
        console.error("Error saving settings:", error);
        setSettingsState(previousSettings);

        if (
          newData.language &&
          previousSettings.language !== i18n.language
        ) {
          await i18n.changeLanguage(previousSettings.language);
        }

        if (newData.theme) {
          setTheme(previousSettings.theme as "light" | "dark");
        }

        throw error;
      }
    },
    [setTheme, settings],
  );

  const value = React.useMemo(
    () => ({
      currency: settings.base_currency,
      language: settings.language,
      theme: settings.theme,
      requireReceiptReview: settings.require_receipt_review,
      menu: settings.menu,
      isLoading,
      updateSettings,
      reloadSettings,
    }),
    [
      settings.base_currency,
      settings.language,
      settings.theme,
      settings.require_receipt_review,
      settings.menu,
      isLoading,
      updateSettings,
      reloadSettings,
    ],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
};
