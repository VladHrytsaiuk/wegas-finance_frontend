import { useLocation } from "react-router-dom";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { useOnboarding } from "./state";
import { INVEST_SLIDES, welcomeSlides } from "./texts";
import { Slides } from "./Slides";

// Привітання поверх будь-якого екрана: одразу після реєстрації та під час першого
// переходу в інвестиції.

function Onboarding() {
  const { ready, state, user, isStartupper, update } = useOnboarding();
  const { pathname } = useLocation();
  const isMobile = useIsMobile();

  if (!ready) return null;
  if (state.welcome) {
    return (
      <Slides
        label="Знайомство з WEGAS Finance"
        slides={welcomeSlides(user, isStartupper, isMobile)}
        finish="Почати"
        onClose={() => update({ welcome: false })}
      />
    );
  }
  // onb_off ставлять браузерні перевірки, щоб привітання не закривало їм екран.
  if (pathname.startsWith("/investments") && !isStartupper && !state.invest && localStorage.getItem("onb_off") !== "1") {
    return <Slides label="Знайомство з інвестиціями" slides={INVEST_SLIDES} finish="До портфеля" onClose={() => update({ invest: true })} />;
  }
  return null;
}

export default Onboarding;
