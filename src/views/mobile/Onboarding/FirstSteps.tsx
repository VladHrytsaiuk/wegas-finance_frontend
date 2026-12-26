import { useEffect, useState } from "react";
import styled from "styled-components";
import {
  HiCheck,
  HiOutlineBuildingLibrary,
  HiOutlineCreditCard,
  HiOutlineDevicePhoneMobile,
  HiOutlineEye,
  HiOutlinePlus,
  HiOutlineUsers,
} from "react-icons/hi2";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { TextAction } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import type { useMobileOverview } from "../Overview/useMobileOverview";
import { ADD_EVENT, useOnboarding } from "./state";

// «Перші кроки»: чотири справи, після яких застосунок уже корисний. Крок
// відмічається сам, щойно це видно з даних.

type Data = ReturnType<typeof useMobileOverview>;

const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isApple = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

// eslint-disable-next-line react-refresh/only-export-components
export function useFirstSteps(data: Data) {
  const { state, user, complete, update } = useOnboarding();
  const hasAccount = data.accounts.some((a) => !a.is_group && !a.is_archived && a.user_id === user?.id);
  const hasOperation = data.recent.length > 0;
  const installed = isInstalled();
  const done = state.done ?? [];
  const active = !!state.steps && !data.isLoading;

  // Зроблене раз лишається зробленим, навіть якщо перемкнули погляд на іншу людину.
  useEffect(() => {
    if (!active) return;
    if (hasAccount) complete("account");
    if (hasOperation) complete("operation");
    if (installed) complete("home");
  }, [active, hasAccount, hasOperation, installed, complete]);

  const passed = {
    account: hasAccount || done.includes("account"),
    operation: hasOperation || done.includes("operation"),
    overview: done.includes("overview"),
    home: installed || done.includes("home"),
  };
  const count = Object.values(passed).filter(Boolean).length;
  return { active, passed, count, finished: active && count === 4, complete, hide: () => update({ steps: false }) };
}

export type FirstStepsState = ReturnType<typeof useFirstSteps>;

const Title = styled.span<{ $done: boolean }>`
  color: ${(p) => (p.$done ? "var(--m-label-2)" : "inherit")};
`;

const Hide = styled(TextAction)`
  margin: -12px 0;
`;

const Say = styled.div`
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 4px 0 8px;

  img {
    flex-shrink: 0;
    width: 48px;
    height: 48px;
    border-radius: 50%;
  }

  h3 {
    margin: 0 0 4px;
    font-size: 19px;
    font-weight: 700;
  }

  p {
    margin: 0;
    font-size: 16px;
    line-height: 1.45;
    color: var(--m-label-2);
    text-wrap: pretty;
  }
`;

const Numbered = styled.ol`
  margin: 0;
  padding: 0 0 8px 22px;
  font-size: 16px;
  line-height: 1.6;

  kbd {
    padding: 1px 7px;
    border-radius: 6px;
    background: var(--m-surface-2);
    font-family: inherit;
    font-weight: 600;
  }
`;

const TOUR = [
  { title: "Скільки є", text: "Головна сума — це всі гроші на рахунках. Дотик по ній покаже, де саме вони лежать, а око поруч сховає суми." },
  { title: "Скільки пішло", text: "Нижче — витрати й доходи місяця та порівняння з минулим за ті самі дні." },
  { title: "Що потребує уваги", text: "Чеки на розбір, строки, борги й комуналка. Якщо там порожньо, усе гаразд." },
];

function Speech({ title, text }: { title: string; text: string }) {
  return (
    <Say>
      <img src="/OurBranding/hasyk/avatar-tato.svg" alt="" width={48} height={48} />
      <div>
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
    </Say>
  );
}

interface FirstStepsProps {
  data: Data;
  steps: FirstStepsState;
  onAddAccount: () => void;
}

export function FirstSteps({ data, steps, onAddAccount }: FirstStepsProps) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState<"overview" | "home" | null>(null);
  const [page, setPage] = useState(0);
  const { passed, count, complete, hide } = steps;

  const step = (done: boolean, icon: React.ReactNode, title: string, subtitle: string, onClick: () => void) => (
    <Row
      onClick={onClick}
      leading={<Tile icon={done ? <HiCheck size={20} /> : icon} tint={done ? "gray" : "green"} />}
      title={<Title $done={done}>{title}</Title>}
      subtitle={subtitle}
      wrapSubtitle
      chevron={!done}
      label={done ? `${title}: зроблено` : undefined}
    />
  );

  const close = () => setOpen(null);
  const finishHome = () => {
    complete("home");
    close();
  };

  return (
    <>
      <Section title={`Перші кроки: ${count} з 4`} action={<Hide type="button" onClick={hide}>Сховати</Hide>}>
        <Group>
          {step(passed.account, <HiOutlineCreditCard size={20} />, "Додайте рахунок", "Картка, готівка чи скарбничка: те, чим платите щодня", onAddAccount)}
          {step(
            passed.operation,
            <HiOutlinePlus size={20} />,
            "Запишіть операцію",
            isMobile ? "Натисніть «+»: сума, категорія, «Зберегти»" : "Клавіша N: сума, категорія, «Зберегти»",
            () => window.dispatchEvent(new Event(ADD_EVENT)),
          )}
          {step(passed.overview, <HiOutlineEye size={20} />, "Гляньте на Огляд", "Скільки є, скільки пішло і що потребує уваги", () => {
            setPage(0);
            setOpen("overview");
          })}
          {step(
            passed.home,
            <HiOutlineDevicePhoneMobile size={20} />,
            isMobile ? "Поставте на головний екран" : "Запамʼятайте три клавіші",
            isMobile ? "Відкриватиметься як звичайний застосунок" : "З ними все швидше",
            () => setOpen("home"),
          )}
        </Group>
        {data.isNew && (
          <Group>
            <Row to="/settings/integrations" leading={<Tile icon={<HiOutlineBuildingLibrary size={20} />} />} title="Підключити Monobank" subtitle="Рахунки й операції зʼявляться самі" chevron />
            {data.members.length <= 1 && (
              <Row to="/settings/users" leading={<Tile icon={<HiOutlineUsers size={20} />} />} title="Приєднатися до родини" subtitle="Якщо вам дали код із 6 цифр" chevron />
            )}
          </Group>
        )}
      </Section>

      <Sheet
        open={open === "overview"}
        onOpenChange={(o) => !o && close()}
        title={`Огляд: ${page + 1} з ${TOUR.length}`}
        cancelLabel="Закрити"
        footer={
          <PrimaryButton
            type="button"
            onClick={() => {
              if (page < TOUR.length - 1) return setPage(page + 1);
              complete("overview");
              close();
            }}
          >
            {page < TOUR.length - 1 ? "Далі" : "Зрозуміло"}
          </PrimaryButton>
        }
      >
        <Speech {...TOUR[page]} />
      </Sheet>

      <Sheet
        open={open === "home"}
        onOpenChange={(o) => !o && close()}
        title={isMobile ? "На головний екран" : "Клавіші"}
        cancelLabel="Закрити"
        footer={
          <PrimaryButton type="button" onClick={finishHome}>
            {isMobile ? "Уже поставили" : "Зрозуміло"}
          </PrimaryButton>
        }
      >
        {isMobile ? (
          <>
            <Speech title="Я житиму поруч з іншими" text="Поставте мене на головний екран, і відкриватимусь одним дотиком, без адресного рядка." />
            {isApple() ? (
              <Numbered>
                <li>Відкрийте цю сторінку в Safari.</li>
                <li>Натисніть «Поділитися» (квадрат зі стрілкою).</li>
                <li>Оберіть «На Початковий екран», потім «Додати».</li>
              </Numbered>
            ) : (
              <Numbered>
                <li>Відкрийте меню браузера «⋮».</li>
                <li>Оберіть «Додати на головний екран» або «Установити застосунок».</li>
                <li>Підтвердьте.</li>
              </Numbered>
            )}
          </>
        ) : (
          <>
            <Speech title="Три клавіші" text="Працюють, коли нічого не вводите." />
            <Numbered>
              <li><kbd>N</kbd> — нова операція</li>
              <li><kbd>/</kbd> — пошук на екрані</li>
              <li><kbd>Enter</kbd> — зберегти</li>
            </Numbered>
          </>
        )}
      </Sheet>
    </>
  );
}
