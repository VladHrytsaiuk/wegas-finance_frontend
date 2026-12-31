import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { HiChevronRight } from "react-icons/hi2";
import styled, { css } from "styled-components";

import { usePageTitle } from "../../../hooks/usePageTitle";
import { StatusScreen } from "../../../mobile/StatusScreen";
import { MobileTokens } from "../../../mobile/tokens";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { LETTER, LETTER_SEALED } from "../Reminders/letter";
import { BASKET, claimGift, tripName, WISHES } from "./claimGift";
import { openBox, readGift, toAnswers, writeGift, type GiftAnswers, type GiftBox, type GiftState } from "./giftState";

// Подарунок за QR: спершу квест (своя сторінка у вікні; без sandbox: у ньому Chrome віддає кліки сторінці під вікном), далі Гасик
// перетворює відповіді на ціль, вішліст, покупки й нагадування.

const Quest = styled.iframe`
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  border: none;
  background: #0b1d3a;
`;

const Page = styled.main.attrs<{ "data-m-screen"?: string }>({ "data-m-screen": "" })`
  height: 100dvh;
  overflow-y: auto;
  box-sizing: border-box;
  padding: calc(env(safe-area-inset-top) + 20px) 20px calc(env(safe-area-inset-bottom) + 20px);
  display: flex;
  flex-direction: column;
  align-items: center;
  background: var(--m-brand);
  color: var(--m-on-brand);
  font-family: var(--m-font);
  -webkit-font-smoothing: antialiased;

  & > * {
    flex-shrink: 0;
  }

  h1 {
    margin: 0;
    max-width: 12em;
    font-size: clamp(30px, 9vw, 42px);
    line-height: 1.1;
    font-weight: 800;
    letter-spacing: -0.03em;
    text-align: center;
    text-wrap: balance;
  }

  & > p {
    margin: 10px 0 0;
    max-width: 24em;
    font-size: 17px;
    line-height: 1.45;
    text-align: center;
    color: var(--m-on-brand-2);
    text-wrap: balance;
  }
`;

const Things = styled.ul`
  width: 100%;
  max-width: 420px;
  margin: 24px 0;
  padding: 0;
  list-style: none;
  border-radius: var(--m-radius-card);
  background: var(--m-card);
  color: var(--m-label);
  overflow: hidden;

  li + li {
    border-top: 1px solid var(--m-separator);
  }
`;

const thing = css`
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 62px;
  padding: 10px 16px;
  box-sizing: border-box;
  color: inherit;
  text-decoration: none;

  div {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  strong {
    display: block;
    font-size: 16px;
    line-height: 1.3;
    font-weight: 600;
  }

  span {
    font-size: 14px;
    line-height: 1.35;
    color: var(--m-label-2);
  }

  svg {
    flex-shrink: 0;
    color: var(--m-label-3);
  }
`;

const Thing = styled.div`
  ${thing}
`;

const ThingLink = styled(Link)`
  ${thing}

  &:focus-visible {
    outline-offset: -3px !important;
  }
`;

const Buttons = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  max-width: 420px;
  margin-top: auto;
`;

const Button = styled.button.attrs({ type: "button" })<{ $main?: boolean }>`
  min-height: 52px;
  padding: 8px 16px;
  border: none;
  border-radius: 14px;
  background: ${(p) => (p.$main ? "var(--m-brand-button)" : "none")};
  color: ${(p) => (p.$main ? "var(--m-on-brand-button)" : "var(--m-on-brand)")};
  font: inherit;
  font-size: 17px;
  font-weight: 600;
  cursor: pointer;

  &:active,
  &:disabled {
    opacity: 0.75;
  }

  &:focus-visible {
    outline: 2px solid var(--m-on-brand) !important;
    outline-offset: 2px;
  }
`;

const Problem = styled.p`
  margin: 0 0 12px !important;
  color: var(--m-on-brand) !important;
  font-weight: 600;
`;

const things = (gift: GiftAnswers) =>
  [
    gift.trip && { to: "/goals", title: tripName(gift.trip), text: gift.amount ? `Ціль на ${gift.amount.toLocaleString("uk-UA")} ₴` : "Ціль, суму вирішите разом" },
    gift.wishes.length > 0 && { to: "/wishlist", title: WISHES, text: gift.wishes.join(", ") },
    gift.basket.length > 0 && { to: "/shopping", title: BASKET, text: gift.basket.join(", ") },
    gift.letter && { to: "/reminders", title: LETTER, text: `${LETTER_SEALED}, бачиш лише ти` },
  ].filter((x) => !!x);

/** Крок памʼятає застосунок, тож вписуємо його в сторінку. */
const withState = (html: string, { step, answers }: GiftState) =>
  html.replace("<head>", () => `<head><script>window.GIFT_STATE=${JSON.stringify({ step, answers }).replaceAll("<", "\\u003c")}</script>`);

const newGift = (key: string): GiftState => ({ key, step: 0, answers: {} });

export default function MobileGift() {
  usePageTitle("Подарунок");
  const navigate = useNavigate();
  const { hash } = useLocation();
  const queryClient = useQueryClient();
  const frame = useRef<HTMLIFrameElement>(null);

  const [state, setState] = useState<GiftState | null>(() => {
    const saved = readGift();
    const key = hash.slice(1);
    return key && key !== saved?.key ? newGift(key) : saved;
  });
  const [box, setBox] = useState<GiftBox | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [run, setRun] = useState(0);
  const [taking, setTaking] = useState(false);
  const [problem, setProblem] = useState("");
  const key = state?.key;

  const save = (next: GiftState) => {
    writeGift(next);
    setState(next);
  };

  useEffect(() => {
    if (!key) return;
    let gone = false;
    openBox(key).then(
      (opened) => !gone && setBox(opened),
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
    };
  }, [key, attempt]);

  // Сторінку квесту складаємо раз на проходження: кожна зміна адреси вікна почала б його спочатку.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const quest = useMemo(() => (box && state ? withState(box.html, state) : ""), [box, run]);

  useEffect(() => {
    if (!key) return;
    const listen = (event: MessageEvent) => {
      if (!frame.current || event.source !== frame.current.contentWindow || !event.data?.gift) return;
      const { type, step, answers, gift } = event.data;
      setState((now) => {
        const from = now ?? newGift(key);
        const next =
          type === "done" ? { ...from, gift: toAnswers(gift), claimed: false, later: false }
          : type === "state" ? { ...from, step: Number(step) || 0, answers: answers ?? {} }
          : from;
        writeGift(next);
        return next;
      });
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [key]);

  if (!state || failed) {
    return (
      <StatusScreen
        pose={failed ? "pomylka" : "poshuk"}
        title={failed ? "Подарунок не відкрився" : "Тут захований подарунок"}
        message={failed ? "Перевір інтернет і спробуй ще раз або відскануй QR-код знову." : "Щоб його відкрити, відскануй QR-код."}
        actionLabel={failed ? "Спробувати ще раз" : "На головну"}
        onAction={() => {
          if (!failed) return navigate("/dashboard");
          setFailed(false);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }

  if (!box) return <Page aria-busy="true"><MobileTokens /></Page>;

  if (!state.gift) {
    return (
      <Quest
        key={run}
        ref={frame}
        title="Новорічний квест"
        allow="web-share; clipboard-write"
        srcDoc={quest}
      />
    );
  }

  const gift = state.gift;
  const signedIn = !!localStorage.getItem("token");

  const take = async () => {
    if (!signedIn) {
      if (state.later) save({ ...state, later: false });
      return navigate("/login");
    }
    setTaking(true);
    setProblem("");
    try {
      await claimGift(gift, box.photo);
      void queryClient.invalidateQueries();
      save({ ...state, claimed: true });
    } catch {
      setProblem(
        localStorage.getItem("token")
          ? "Не все вдалося перенести. Спробуй ще раз, нічого не подвоїться."
          : "Вхід застарів. Увійди ще раз, відповіді на місці.",
      );
    } finally {
      setTaking(false);
    }
  };

  const again = () => {
    if (!state.claimed && !window.confirm("Відповіді зітруться. Почати квест спочатку?")) return;
    save(newGift(state.key));
    setRun((n) => n + 1);
  };

  return (
    <Page>
      <MobileTokens />
      <Hasyk pose="sviata" width={state.claimed ? 220 : 180} />
      <h1>{state.claimed ? box.bye : box.hello}</h1>
      <p>{state.claimed ? box.byeText : "Гасик перетворить твої відповіді на справжні речі у WEGAS. Їх побачить і твоя родина."}</p>
      <Things>
        {things(gift).map(({ to, title, text }) => {
          const words = (
            <div>
              <strong>{title}</strong>
              <span>{text}</span>
            </div>
          );
          return (
            <li key={to}>
              {state.claimed ? <ThingLink to={to}>{words}<HiChevronRight size={16} aria-hidden="true" /></ThingLink> : <Thing>{words}</Thing>}
            </li>
          );
        })}
      </Things>
      <Buttons>
        {problem && <Problem role="alert">{problem}</Problem>}
        {state.claimed ? (
          <Button $main onClick={() => navigate("/dashboard")}>Відкрити WEGAS</Button>
        ) : (
          <Button $main disabled={taking} onClick={take}>
            {taking ? "Розкладаємо…" : signedIn ? "Забрати все" : "Увійти й забрати"}
          </Button>
        )}
        {signedIn && !state.claimed && (
          <Button
            disabled={taking}
            onClick={() => {
              save({ ...state, later: true });
              navigate("/dashboard");
            }}
          >
            Пізніше
          </Button>
        )}
        <Button disabled={taking} onClick={again}>Пройти квест ще раз</Button>
      </Buttons>
    </Page>
  );
}
