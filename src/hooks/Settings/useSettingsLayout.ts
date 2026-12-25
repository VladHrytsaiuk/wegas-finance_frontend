import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useHeader } from "../../context/HeaderContext";
import { useLogout } from "../Auth/useLogout";

export const useSettingsLayout = () => {
  const { t } = useTranslation();
  const handleLogout = useLogout();
  const { setPageTitle, resetPageTitle } = useHeader();

  // Встановлюємо заголовок "Налаштування"
  useEffect(() => {
    setPageTitle(t("settings:settingsLayout.header"), "");
    return () => resetPageTitle();
  }, [t, setPageTitle, resetPageTitle]);

  return {
    actions: {
      handleLogout,
    },
    t,
  };
};
