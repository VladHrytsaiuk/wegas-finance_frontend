import { useTranslation } from "react-i18next";

import { useMoveBack } from "../hooks/useMoveBack";
import { usePageTitle } from "../hooks/usePageTitle";
import { StatusScreen } from "../mobile/StatusScreen";

function PageNotFound() {
  const { t } = useTranslation();
  const moveBack = useMoveBack();
  usePageTitle(t("legacy:pageNotFound.title", "Сторінку не знайдено"));

  return (
    <StatusScreen
      title={t("legacy:pageNotFound.title")}
      message={t("legacy:pageNotFound.description", "Сторінку не знайдено або у вас немає прав для її перегляду")}
      actionLabel={t("legacy:pageNotFound.back_button")}
      onAction={moveBack}
    />
  );
}

export default PageNotFound;
