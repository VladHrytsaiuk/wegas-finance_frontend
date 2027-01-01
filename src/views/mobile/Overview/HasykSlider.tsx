import { useRef, useState, type ReactNode, type TouchEvent } from "react";
import { HiChevronLeft, HiChevronRight, HiOutlineBanknotes, HiOutlineCube, HiOutlineDevicePhoneMobile, HiOutlineKey, HiOutlineReceiptPercent, HiOutlineShoppingCart, HiOutlineTag, HiXMark } from "react-icons/hi2";
import { useNavigate } from "react-router-dom";
import styled, { css, keyframes } from "styled-components";

import { desk } from "../../../desktop/pane";
import { brandLogo } from "../../../mobile/brandLogo";
import { Amount } from "../../../mobile/ui/Group";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { ActionButton } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import { CategoryReviewSheet } from "../CategoryReview/CategoryReviewSheet";
import { HasykCard } from "./HasykCard";
import type { HasykTip } from "./hasykTip";
import type { HasykTask } from "./useHasykTasks";
import { WhySheet } from "./WhySheet";

// Один блок, у якому перемикаються завдання:
// логотип, назва, сума й одна дія. Порада стоїть останньою. Коли завдань немає,
// Гасик має власну велику картку. Усі сторінки лежать в одній клітинці сітки, тож
// висота стала й екран під блоком не стрибає.

/** Скільки секунд видно одну сторінку. */
const TURN = 8;

const Block = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 16px;
  border-radius: var(--m-radius-card);
  /* Фірмовий зелений, як у пораді Гасика, однаковий в обох темах. Вміст бере ті самі
     токени, тож перевизначаємо їх для темного тла. */
  --m-label: var(--m-on-brand);
  --m-label-2: var(--m-on-brand-2);
  --m-accent: #ffffff;
  --m-on-accent: var(--m-brand);
  --m-fill: rgba(255, 255, 255, 0.16);
  --m-tint-green-bg: #ffffff;
  --m-tint-green-fg: var(--m-brand);
  --m-tint-blue-bg: #ffffff;
  --m-tint-blue-fg: var(--m-brand);
  color: var(--m-on-brand);
  background: var(--m-brand);
  touch-action: pan-y;

  ${desk} {
    padding: 20px 24px;
    border-radius: 16px;
  }
`;

const fill = keyframes`
  from { transform: scaleX(0); }
`;

/** Лінії, як в історіях: поточна заповнюється, і тоді блок перемикається сам. */
const Lines = styled.div`
  display: flex;
  gap: 4px;
`;

const Bar = styled.span<{ $state: "past" | "now" | "next"; $held: boolean }>`
  flex: 1;
  height: 3px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.28);
  overflow: hidden;

  i {
    display: ${(p) => (p.$state === "next" ? "none" : "block")};
    height: 100%;
    border-radius: inherit;
    background: var(--m-on-brand);
    transform-origin: left;
    ${(p) =>
      p.$state === "now" &&
      css`
        animation: ${fill} ${TURN}s linear;
        animation-play-state: ${p.$held ? "paused" : "running"};
      `}
  }

  /* Людина розглядає завдання: відлік чекає. */
  @media (hover: hover) {
    ${Block}:hover & i {
      animation-play-state: paused;
    }
  }

  ${Block}:has(:focus-visible) & i {
    animation-play-state: paused;
  }

  /* Без руху — без самоперемикання: лишаються стрілки й палець. */
  @media (prefers-reduced-motion: reduce) {
    i {
      animation: none;
    }
  }
`;

const Head = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 28px;

  h2 {
    margin: 0;
    font-size: 17px;
    line-height: 1.3;
    font-weight: 650;
    letter-spacing: -0.01em;
  }

  ${desk} {
    h2 {
      font-size: 15px;
    }
  }
`;

const Switcher = styled.div`
  display: flex;
  align-items: center;
  margin: -8px -12px -8px 0;
  font-size: 15px;
  color: var(--m-label-2);
`;

const Arrow = styled.button`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: none;
  border-radius: 10px;
  background: none;
  color: var(--m-on-brand);
  cursor: pointer;

  &:active {
    opacity: 0.6;
  }
`;

const Pages = styled.div`
  display: grid;
  min-width: 0;
`;

const appear = keyframes`
  from { opacity: 0; }
`;

const Slide = styled.article<{ $on: boolean }>`
  grid-area: 1 / 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  /* Попередня сторінка зникає одразу, плавно зʼявляється лише нова: інакше тексти
     на мить лягають один на одного. */
  visibility: ${(p) => (p.$on ? "visible" : "hidden")};
  ${(p) =>
    p.$on &&
    css`
      animation: ${appear} 0.18s ease-out;
    `}
`;

const Line = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  /* Однакова для всіх сторінок: довша порада відсунула б кнопку й від коротких завдань. */
  height: 48px;
`;

const Words = styled.div`
  flex: 1;
  min-width: 0;
  /* Два рядки: або назва й підпис, або довга назва. Решта — на екрані за кнопкою. */
  max-height: 43px;
  overflow: hidden;

  h3,
  p {
    margin: 0;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    overflow-wrap: anywhere;
    line-height: 1.3;
  }

  h3 {
    font-size: 16px;
    font-weight: 600;
  }

  p {
    margin-top: 2px;
    font-size: 14px;
    -webkit-line-clamp: 1;
    color: var(--m-label-2);
  }
`;

const Actions = styled.div`
  display: flex;
  gap: 8px;

  & > * {
    flex: 1;
  }

  ${desk} {
    & > * {
      flex: 0 0 auto;
      min-width: 140px;
    }
  }
`;

const Close = styled(Arrow)`
  flex-shrink: 0;
  margin: 0 -12px 0 -8px;
  color: var(--m-label-2);
`;

const ICONS: Record<HasykTask["icon"], ReactNode> = {
  receipt: <HiOutlineReceiptPercent size={24} />,
  phone: <HiOutlineDevicePhoneMobile size={24} />,
  category: <HiOutlineTag size={24} />,
  shopping: <HiOutlineShoppingCart size={24} />,
  asset: <HiOutlineCube size={24} />,
  money: <HiOutlineBanknotes size={24} />,
  access: <HiOutlineKey size={24} />,
};

const SWIPE = 40;
/** Одна назва на всі поради: закрили одну — на її місці видно наступну. */
const TIP = "tip";

function Task({ task, onOpen }: { task: HasykTask; onOpen: () => void }) {
  return (
    <>
      <Line>
        <Tile logo={task.shop ? brandLogo(task.shop) : null} icon={ICONS[task.icon]} tint={task.icon === "category" ? "blue" : "green"} size={44} />
        <Words>
          <h3>{task.title}</h3>
          {task.text && <p>{task.text}</p>}
        </Words>
        {task.amount && <Amount>{task.amount}</Amount>}
      </Line>
      <Actions>
        <ActionButton $primary onClick={onOpen}>
          {task.action}
        </ActionButton>
      </Actions>
    </>
  );
}

function Tip({ tip, active, onHide }: { tip: HasykTip; active: boolean; onHide: () => void }) {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Line>
        {active ? <Hasyk pose={tip.pose} width={52} plays={2} /> : <span style={{ flex: "0 0 52px", height: 52 }} />}
        <Words>
          <h3>{tip.title}</h3>
          {tip.text && <p>{tip.text}</p>}
        </Words>
        <Close type="button" aria-label="Сховати пораду" onClick={onHide}>
          <HiXMark size={18} aria-hidden="true" />
        </Close>
      </Line>
      <Actions>
        <ActionButton $primary onClick={() => navigate(tip.to, { state: tip.state })}>
          {tip.action}
        </ActionButton>
        {tip.why && (
          <ActionButton aria-haspopup="dialog" onClick={() => setAsking(true)}>
            Звідки це?
          </ActionButton>
        )}
      </Actions>
      {tip.why && <WhySheet open={asking} onOpenChange={setAsking} title={tip.title} why={tip.why} />}
    </>
  );
}

interface Props {
  tasks: HasykTask[];
  tip?: HasykTip;
  /** Порада нагальніша за завдання. */
  tipFirst?: boolean;
  onHideTip: () => void;
}

export function HasykSlider({ tasks, tip, tipFirst, onHideTip }: Props) {
  const navigate = useNavigate();
  // Памʼятаємо саме завдання, а не його номер: коли додасться нове, видно те саме.
  const [picked, setPicked] = useState<string | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  // Вікно лишається й після останньої відповіді, коли самого завдання вже немає.
  const [reviewing, setReviewing] = useState(false);
  const [held, setHeld] = useState(false);

  const own = tasks.map((task) => task.key);
  const keys = tip ? (tipFirst ? [TIP, ...own] : [...own, TIP]) : own;
  const at = Math.max(0, keys.indexOf(picked ?? ""));
  const many = keys.length > 1;
  const go = (step: number) => setPicked(keys[(at + step + keys.length) % keys.length]);
  const sheet = <CategoryReviewSheet open={reviewing} onOpenChange={setReviewing} />;
  if (tasks.length === 0) {
    return (
      <>
        {tip && <HasykCard key={tip.key} tip={tip} onHide={onHideTip} />}
        {reviewing && sheet}
      </>
    );
  }

  const onTouchEnd = (e: TouchEvent) => {
    const from = touch.current;
    touch.current = null;
    setHeld(false);
    if (!from || !many) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  return (
    <>
      <Block
        aria-label="Завдання"
        onTouchStart={(e) => {
          touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          setHeld(true);
        }}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => setHeld(false)}
      >
        {many && (
          <Lines role="img" aria-label={`${at + 1} з ${keys.length}`}>
            {keys.map((key, i) => (
              <Bar key={key} $state={i < at ? "past" : i === at ? "now" : "next"} $held={held || reviewing}>
                <i onAnimationEnd={() => go(1)} />
              </Bar>
            ))}
          </Lines>
        )}
        <Head>
          <h2>{keys[at] === TIP ? "Гасик радить" : "Треба розібрати"}</h2>
          {many && (
            <Switcher>
              <Arrow type="button" aria-label="Попереднє" onClick={() => go(-1)}>
                <HiChevronLeft size={18} aria-hidden="true" />
              </Arrow>
              <Arrow type="button" aria-label="Наступне" onClick={() => go(1)}>
                <HiChevronRight size={18} aria-hidden="true" />
              </Arrow>
            </Switcher>
          )}
        </Head>
        <Pages>
          {tasks.map((task) => (
            <Slide key={task.key} $on={task.key === keys[at]} aria-label={task.title}>
              <Task task={task} onOpen={() => (task.to ? navigate(task.to) : setReviewing(true))} />
            </Slide>
          ))}
          {tip && (
            <Slide key={tip.key} as="section" $on={keys[at] === TIP} aria-label="Порада Гасика">
              <Tip tip={tip} active={keys[at] === TIP} onHide={onHideTip} />
            </Slide>
          )}
        </Pages>
      </Block>
      {sheet}
    </>
  );
}
