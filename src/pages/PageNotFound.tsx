import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useMoveBack } from "../hooks/useMoveBack";
import { usePageTitle } from "../hooks/usePageTitle";
import { StatusScreen } from "../mobile/StatusScreen";

const RELOADED = "not-found-reloaded";

/**
 * Застосунок, відкритий ще до оновлення, не знає нових сторінок. Тож спершу раз
 * перезавантажуємось, і лише коли адреси немає й у свіжій версії, кажемо про це.
 */
function mayBeOutdated() {
  try {
    const { href } = window.location;
    return sessionStorage.getItem(RELOADED) !== href;
  } catch {
    return false;
  }
}

function PageNotFound() {
  const { t } = useTranslation();
  const moveBack = useMoveBack();
  const [outdated] = useState(mayBeOutdated);
  usePageTitle(t("legacy:pageNotFound.title", "Сторінку не знайдено"));

  useEffect(() => {
    if (!outdated) return;
    sessionStorage.setItem(RELOADED, window.location.href);
    window.location.reload();
  }, [outdated]);

  if (outdated) return null;
  return (
    <StatusScreen
      pose="poshuk"
      title={t("legacy:pageNotFound.title")}
      message={t("legacy:pageNotFound.description", "Сторінку не знайдено або у вас немає прав для її перегляду")}
      actionLabel={t("legacy:pageNotFound.back_button")}
      onAction={moveBack}
    />
  );
}

export default PageNotFound;
