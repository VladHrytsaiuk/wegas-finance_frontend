import { useLocation, useNavigate } from "react-router-dom";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { useOnboarding } from "./state";
import { investTour, mainTour } from "./tours";
import { Tour } from "./Tour";

// Екскурсія з Гасиком: одразу після реєстрації та під час першого переходу в
// інвестиції.

function Onboarding() {
  const { ready, state, isStartupper, update } = useOnboarding();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  // Тур інвестицій сам ходить по розділах, тож тримаємо його, доки не закриють.
  // onb_off ставлять браузерні перевірки, щоб він не закривав їм екран.
  const invest = pathname.startsWith("/investments") && !isStartupper && !state.invest && localStorage.getItem("onb_off") !== "1";

  if (!ready) return null;
  if (state.welcome) {
    return (
      <Tour
        key="main"
        label="Знайомство з WEGAS Finance"
        steps={mainTour(isStartupper, isMobile)}
        finish="Почати"
        onClose={() => {
          update({ welcome: false });
          navigate("/dashboard", { replace: true });
        }}
      />
    );
  }
  if (invest) {
    return (
      <Tour
        key="invest"
        label="Знайомство з інвестиціями"
        steps={investTour(isMobile)}
        finish="До портфеля"
        onClose={() => {
          update({ invest: true });
          navigate("/investments/dashboard", { replace: true });
        }}
      />
    );
  }
  return null;
}

export default Onboarding;
