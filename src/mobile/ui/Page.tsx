import type { ReactNode } from "react";
import { HiChevronUpDown } from "react-icons/hi2";
import styled from "styled-components";

import { desk } from "../../desktop/pane";
import { balanceText } from "../../utils/privacy";
import { HideAmounts } from "./HideAmounts";

// Спільний каркас вкладених екранів. Раніше кожен екран мав власну копію цих
// блоків, і відступи, висоти й кнопки потроху розійшлися.

export const Page = styled.div.attrs<{ "data-m-screen"?: string }>({ "data-m-screen": "" })`
  min-height: 100%;
  background: var(--m-bg);
  color: var(--m-label);
  font-family: var(--m-font);
  -webkit-font-smoothing: antialiased;
`;

export const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: 4px var(--m-gutter) 40px;

  ${desk} {
    gap: 24px;
    /* Без панелі «Назад» заголовок стає на її місце. */
    [data-pane]:not([data-back]) & {
      padding-top: 20px;
    }

    /* Дії екрана стоять у рядку з назвою: довга назва їх не накриває, а решта
       шапки займає всю ширину. */
    [data-pane="detail"] [data-floating] + & > header:first-child[data-head],
    [data-pane="detail"] [data-floating] + & > header:first-child > [data-head] {
      padding-right: 72px;
    }

    [data-pane="detail"] [data-floating]:has(button ~ button) + & > header:first-child[data-head],
    [data-pane="detail"] [data-floating]:has(button ~ button) + & > header:first-child > [data-head] {
      padding-right: 124px;
    }
  }
`;

/** Сортування чи групування біля заголовка списку. */
export const SortButton = styled.button.attrs({ type: "button" })`
  min-height: 44px;
  white-space: nowrap;
  margin: -12px 0;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 15px;
  text-align: right;
  color: var(--m-accent);

  svg {
    margin: 0 -3px -3px 3px;
  }
  cursor: pointer;
`;

/** Сортування чи групування: подвійна стрілка каже, що це вибір, а не дія. */
export function SortPick({ label, onClick }: { label?: string; onClick: () => void }) {
  return (
    <SortButton onClick={onClick}>
      {label}
      <HiChevronUpDown size={16} aria-hidden="true" />
    </SortButton>
  );
}

export const Note = styled.p`
  margin: 0;
  font-size: 16px;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

// --- Дії на екрані деталей: одна головна, решта тихі ---

export const Actions = styled.div`
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 8px;

  ${desk} {
    max-width: 520px;

    & > :only-child {
      max-width: 260px;
    }
  }
`;

export const ActionButton = styled.button.attrs({ type: "button" })<{ $primary?: boolean }>`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 48px;
  padding: 6px 10px;
  border: none;
  border-radius: var(--m-radius-group);
  font: inherit;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  color: ${(p) => (p.$primary ? "var(--m-on-accent)" : "var(--m-label)")};
  background: ${(p) => (p.$primary ? "var(--m-accent)" : "var(--m-fill)")};

  &:active {
    opacity: 0.8;
  }

  &:disabled {
    opacity: 0.45;
    cursor: default;
  }

  ${desk} {
    min-height: 40px;
    font-size: 15px;
    border-radius: 11px;

    &:hover:not(:disabled) {
      filter: brightness(${(p) => (p.$primary ? 1.08 : 0.97)});
    }
  }
`;

// --- Шапка деталей: що це, скільки, коротке пояснення. Усе по лівому краю ---

const HeroBox = styled.header`
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const HeroHead = styled.div`
  /* Сіра плитка лежить просто на тлі екрана: на телефоні вона біла, як картка. */
  --m-tint-gray-bg: var(--m-field);
  display: flex;
  align-items: center;
  gap: 12px;
`;

const HeroText = styled.div`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
`;

const HeroName = styled.h1`
  margin: 0;
  font-size: 22px;
  line-height: 1.2;
  font-weight: 700;
  letter-spacing: -0.01em;
  overflow-wrap: break-word;
  text-wrap: balance;
`;

const HeroMeta = styled.p`
  margin: 0;
  font-size: 15px;
  line-height: 1.35;
  color: var(--m-label-2);
  overflow-wrap: anywhere;
`;

const HeroFigure = styled.p<{ $tone: "default" | "income" | "muted" | "warn" | "danger" }>`
  margin: 0;
  font-size: clamp(30px, 10.9vw, 44px);

  ${desk} {
    font-size: 38px;
  }
  line-height: 1.05;
  font-weight: 650;
  letter-spacing: -0.035em;
  overflow-wrap: anywhere;
  color: ${(p) =>
    p.$tone === "income"
      ? "var(--m-accent)"
      : p.$tone === "warn" || p.$tone === "danger"
        ? `var(--m-${p.$tone})`
        : p.$tone === "muted"
          ? "var(--m-label-2)"
          : "var(--m-label)"};
  text-decoration: ${(p) => (p.$tone === "muted" ? "line-through" : "none")};

  small {
    font-size: 0.56em;
    letter-spacing: -0.02em;
    color: var(--m-label-2);
  }
`;

const HeroNote = styled.div`
  margin-top: -6px;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;
`;

interface DetailHeroProps {
  tile?: ReactNode;
  title: ReactNode;
  meta?: ReactNode;
  /** Уже відформатована сума; копійки й валюту робимо меншими. */
  amount?: string;
  /** Це залишок: поруч око, що ховає суми. */
  balance?: boolean;
  tone?: "default" | "income" | "muted" | "warn" | "danger";
  note?: ReactNode;
}

export function DetailHero({ tile, title, meta, amount, balance, tone = "default", note }: DetailHeroProps) {
  return (
    <HeroBox>
      <HeroHead data-head="">
        {tile}
        <HeroText>
          <HeroName>{title}</HeroName>
          {meta && <HeroMeta>{meta}</HeroMeta>}
        </HeroText>
      </HeroHead>
      {amount && (
        <HeroFigure $tone={tone}>
          <MoneyText value={balance ? balanceText(amount) : amount} />
          {balance && <HideAmounts />}
        </HeroFigure>
      )}
      {note && <HeroNote>{note}</HeroNote>}
    </HeroBox>
  );
}

/** Ціла частина звичайним розміром, копійки й валюта — меншим. */
export function MoneyText({ value }: { value: string }) {
  const match = value.match(/^(.*?)((?:[.,]\d{2})?[\s\u00a0]\D+)$/);
  if (!match) return <>{value}</>;
  return (
    <>
      {match[1]}
      {/* Крапки стоять вище за цифри: знак валюти піднімаємо до них. */}
      <small style={match[1].includes("•") ? { verticalAlign: "0.2em" } : undefined}>{match[2]}</small>
    </>
  );
}

// --- Позначка стану ---

export const StatusBadge = styled.span<{ $tone: "accent" | "warning" | "muted" }>`
  align-self: flex-start;
  display: inline-block;
  padding: 3px 10px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  color: ${(p) => (p.$tone === "accent" ? "var(--m-accent)" : p.$tone === "warning" ? "var(--m-warn)" : "var(--m-label-2)")};
  background: ${(p) =>
    p.$tone === "accent" ? "var(--m-accent-soft)" : p.$tone === "warning" ? "var(--m-tint-orange-bg)" : "var(--m-fill)"};
`;

// --- Смужка прогресу: одна для цілей, рахунків, активів і статистики ---

const Track = styled.span<{ $height: number }>`
  display: block;
  width: 100%;
  height: ${(p) => p.$height}px;
  border-radius: ${(p) => p.$height / 2}px;
  background: var(--m-surface-2);
  overflow: hidden;
`;

const Fill = styled.span`
  display: block;
  height: 100%;
  border-radius: inherit;
`;

export function ProgressBar({
  pct,
  color = "var(--m-accent)",
  height = 6,
}: {
  pct: number;
  color?: string;
  height?: number;
}) {
  const width = Math.max(0, Math.min(100, pct));
  return (
    <Track $height={height} aria-hidden="true">
      <Fill style={{ width: `${width}%`, background: color }} />
    </Track>
  );
}
