import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";

import { useAuth } from "../../context/AuthContext";
import { useSettings } from "../../context/SettingsContext";
import { useTheme } from "../../context/ThemeContext";
import type { AuthResponse } from "../../services/apiAuth";
import { settingsService } from "../../services/apiSettings";
import { touchLock } from "../../utils/appLock";
import { giftWaits } from "../../views/mobile/Gift/giftState";

/** Що робимо після вдалого входу — однаково для пароля й для Face ID. */
export function useSignedIn(setToken?: (token: string) => void) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const { unlock } = useAuth();
  const { reloadSettings } = useSettings();
  const queryClient = useQueryClient();

  return useCallback(
    (data: AuthResponse) => {
      // Завантажене належить попередньому акаунту: без цього після входу
      // іншим лишались чужий профіль, дані й меню, аж до оновлення сторінки.
      queryClient.clear();

      localStorage.setItem("token", data.token);
      localStorage.setItem("user_name", data.user.name);
      localStorage.setItem("user_id", data.user.id);
      localStorage.setItem("user_email", data.user.email);
      localStorage.setItem("has_pin", String(!!data.user.has_pin));
      localStorage.setItem("has_passkeys", String(!!data.user.has_passkeys));

      setToken?.(data.token);
      unlock();
      // Щойно підтвердили, що це ви: замок удруге не питає.
      touchLock();

      // Налаштування синхронізуємо фоном, щоб не затримувати перехід.
      settingsService
        .saveSettings({
          language: i18n.language,
          theme: theme,
          base_currency: data.user.base_currency || "UAH",
        })
        .then(reloadSettings)
        .catch((err) => {
          console.warn("Settings sync failed:", err);
          toast.error(t("common:errors.settings_sync_failed", "Не вдалося синхронізувати налаштування"));
        });

      toast.success(t("auth:auth.login_alert_success", { name: data.user.name }));
      navigate(giftWaits() ? "/gift" : "/dashboard", { replace: true });
    },
    [queryClient, setToken, unlock, i18n, theme, reloadSettings, t, navigate],
  );
}
