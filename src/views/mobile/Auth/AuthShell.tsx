import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { HiOutlineMoon, HiOutlineSun } from "react-icons/hi2";
import { Link } from "react-router-dom";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { ENGLISH_ENABLED } from "../../../i18n";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { useTheme } from "../../../context/ThemeContext";
import { MobileTokens } from "../../../mobile/tokens";
import { Hasyk, type HasykPose } from "../../../mobile/ui/Hasyk";
import { Logo } from "../../../mobile/ui/Logo";
import { FeedbackSheet } from "../../../mobile/FeedbackSheet";

// Каркас екранів входу, реєстрації та PIN: логотип, Гасик, заголовок, форма,
// перемикачі мови й теми та «Підтримка / Баг». Прокручується сам контейнер, а
// не документ (глобальні стилі мобільної версії блокують прокрутку body).

const Page = styled.div.attrs<{ "data-m-screen"?: string }>({
  "data-m-screen": "",
})`
  position: relative;
  height: 100dvh;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  display: flex;
  flex-direction: column;
  background: var(--m-bg);
  color: var(--m-label);
  font-family: var(--m-font);
  -webkit-font-smoothing: antialiased;

  ${desk} {
    flex-direction: row;
    overflow: hidden;
  }
`;

// На ПК екран із двох частин: зліва назва й обіцянка, справа форма.
const Side = styled.aside`
  display: none;

  ${desk} {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    flex: 0 0 46%;
    padding: 40px 48px 56px;
    box-sizing: border-box;
    background: var(--m-brand);
    color: var(--m-on-brand);
    overflow: hidden;

    strong {
      display: block;
      max-width: 9em;
      font-size: clamp(40px, 4.6vw, 72px);
      line-height: 1.02;
      font-weight: 800;
      letter-spacing: -0.03em;
      text-wrap: balance;
    }

    p {
      margin: 20px 0 0;
      max-width: 30em;
      font-size: 17px;
      line-height: 1.45;
      color: var(--m-on-brand-2);
    }
  }
`;

/** Родина стоїть просто на нижньому краю панелі. */
const Family = styled.div`
  display: flex;
  justify-content: center;
  margin: 24px -24px -56px;

  /* На низькому вікні важливіші слова. */
  @media (max-height: 620px) {
    display: none;
  }
`;

const FormSide = styled.div`
  display: contents;

  ${desk} {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    overflow-y: auto;
  }
`;

const TopBar = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: calc(env(safe-area-inset-top) + 12px) 16px 0;

  /* Логотип ліворуч; на ПК він уже є на зеленій половині. */
  & > :first-child {
    margin-right: auto;
  }

  /* На найвужчих телефонах логотип менший, щоб кнопка теми не виходила за край. */
  @media (max-width: 359px) {
    & > :first-child {
      height: 20px;
    }
  }

  ${desk} {
    & > :first-child {
      visibility: hidden;
    }
  }
`;

const Pill = styled.div`
  display: flex;
  padding: 2px;
  border-radius: 9px;
  background: var(--m-fill);
`;

const LangButton = styled.button<{ $active: boolean }>`
  min-width: 40px;
  height: 28px;
  padding: 0 10px;
  border: none;
  border-radius: 7px;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  color: ${(p) => (p.$active ? "var(--m-label)" : "var(--m-label-2)")};
  background: ${(p) => (p.$active ? "var(--m-segment-active)" : "transparent")};
  box-shadow: ${(p) => (p.$active ? "0 1px 3px rgba(0, 0, 0, 0.12)" : "none")};
`;

const RoundButton = styled.button`
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 50%;
  background: var(--m-fill);
  color: var(--m-label-2);
  cursor: pointer;
`;

const Main = styled.main`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 24px;
  width: 100%;
  max-width: 400px;
  margin: 0 auto;
  padding: 24px 16px 16px;
  box-sizing: border-box;
`;

const Hero = styled.header`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;

  ${desk} {
    align-items: flex-start;
    text-align: left;

    & > div {
      display: none;
    }
  }

  /* Коли клавіатура забирає пів екрана, лишаються слова й поля. */
  @media (max-height: 600px) {
    & > div {
      display: none;
    }
  }

  h1 {
    margin: 8px 0 0;
    font-size: 28px;
    line-height: 34px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  p {
    margin: 0;
    font-size: 15px;
    color: var(--m-label-2);
  }
`;

const Footer = styled.footer`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 8px 16px calc(env(safe-area-inset-bottom) + 20px);
  font-size: 15px;
  text-align: center;
  text-wrap: pretty;
  color: var(--m-label-2);
`;

export const AuthLinkButton = styled.button`
  padding: 6px 4px;
  border: none;
  background: none;
  font: inherit;
  font-size: 15px;
  color: var(--m-accent);
  cursor: pointer;
`;

/** Посилання в тексті під формою («Зареєструватися»). */
export const AuthLink = styled(Link)`
  padding: 6px 4px;
  font-size: 15px;
  font-weight: 600;
  text-align: center;
  color: var(--m-accent);
  text-decoration: none;
`;

interface AuthShellProps {
  title: string;
  subtitle: string;
  /** Який Гасик зустрічає (лише на телефоні; на ПК там уся родина). */
  pose?: HasykPose;
  children: ReactNode;
  /** Під формою: «Ще немає акаунту? Зареєструватися». */
  footer?: ReactNode;
}

export function AuthShell({
  title,
  subtitle,
  pose = "privit",
  children,
  footer,
}: AuthShellProps) {
  const { t, i18n } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const isMobile = useIsMobile();
  const [feedback, setFeedback] = useState(false);
  const isUk = /^u[ka]/i.test(i18n.resolvedLanguage ?? i18n.language);

  const changeLanguage = (lang: string) => {
    i18n.changeLanguage(lang);
    localStorage.setItem("i18nextLng", lang);
  };

  return (
    <Page>
      <MobileTokens />
      <Side>
        <Logo height={30} onGreen />
        <div>
          <strong>{t("auth:auth.side_title")}</strong>
          <p>{t("auth:auth.side_text")}</p>
        </div>
        {!isMobile && (
          <Family>
            <Hasyk pose="rodyna" width={640} />
          </Family>
        )}
      </Side>
      <FormSide>
      <TopBar>
        <Logo height={24} />
        {ENGLISH_ENABLED && (
          <Pill role="group" aria-label="Language">
            <LangButton
              type="button"
              $active={isUk}
              aria-pressed={isUk}
              onClick={() => changeLanguage("uk")}
            >
              UA
            </LangButton>
            <LangButton
              type="button"
              $active={!isUk}
              aria-pressed={!isUk}
              onClick={() => changeLanguage("en")}
            >
              EN
            </LangButton>
          </Pill>
        )}
        <RoundButton
          type="button"
          aria-label={t("common:themeSwitcher.theme_toggle_tip")}
          onClick={toggleTheme}
        >
          {theme === "light" ? (
            <HiOutlineMoon size={18} />
          ) : (
            <HiOutlineSun size={18} />
          )}
        </RoundButton>
      </TopBar>

      <Main>
        <Hero>
          {isMobile && <Hasyk pose={pose} width={pose === "rodyna" ? 300 : 150} />}
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </Hero>
        {children}
      </Main>

      <Footer>
        {footer}
        <AuthLinkButton type="button" onClick={() => setFeedback(true)}>
          {t("auth:auth.support_link")}
        </AuthLinkButton>
      </Footer>
      </FormSide>

      <FeedbackSheet open={feedback} onOpenChange={setFeedback} />
    </Page>
  );
}
