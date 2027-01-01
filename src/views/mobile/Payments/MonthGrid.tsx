import { HiChevronLeft, HiChevronRight } from "react-icons/hi2";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { plural } from "../../../mobile/plural";
import { nextDateText } from "../Templates/templates";
import { monthCells, type Planned, type PlannedKind } from "./planned";

// Місяць клітинками. Дні з платежами — кнопки: на телефоні крапка, на ПК сума.

const WEEK = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];

const COLOR: Record<PlannedKind, string> = {
  out: "var(--m-chart-expense)",
  in: "var(--m-chart-income)",
  move: "var(--m-label-3)",
  date: "var(--m-label-3)",
};

const Head = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const Title = styled.h2`
  margin: 0;
  font-size: 19px;
  font-weight: 650;
  letter-spacing: -0.01em;

  &::first-letter {
    text-transform: uppercase;
  }

  ${desk} {
    font-size: 17px;
  }
`;

const Steps = styled.div`
  display: flex;
  margin-right: -10px;
`;

const Step = styled.button.attrs({ type: "button" })`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 12px;
  background: none;
  color: var(--m-accent);
  cursor: pointer;

  &:disabled {
    color: var(--m-label-3);
    opacity: 0.5;
    cursor: default;
  }

  @media (hover: hover) {
    &:hover:not(:disabled) {
      background: var(--m-fill);
    }
  }

  &:active:not(:disabled) {
    background: var(--m-surface-2);
  }
`;

interface HeadProps {
  title: string;
  onPrev?: () => void;
  onNext?: () => void;
  unit?: "місяць" | "рік";
}

export function MonthHead({ title, onPrev, onNext, unit = "місяць" }: HeadProps) {
  return (
    <Head>
      <Title aria-live="polite">{title}</Title>
      <Steps>
        <Step aria-label={`Попередній ${unit}`} disabled={!onPrev} onClick={onPrev}>
          <HiChevronLeft size={22} aria-hidden="true" />
        </Step>
        <Step aria-label={`Наступний ${unit}`} disabled={!onNext} onClick={onNext}>
          <HiChevronRight size={22} aria-hidden="true" />
        </Step>
      </Steps>
    </Head>
  );
}

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 2px;
  padding: 10px 8px;
  border-radius: 18px;
  background: var(--m-card);
  font-variant-numeric: tabular-nums;

  ${desk} {
    gap: 4px;
    padding: 0;
    margin: 0 -6px;
    background: none;
  }
`;

const Weekday = styled.span`
  padding: 2px 0 6px;
  font-size: 13px;
  text-align: center;
  color: var(--m-label-2);
`;

const Cell = styled.span<{ $past: boolean; $today: boolean }>`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 0;
  min-height: 48px;
  padding: 5px 2px;
  box-sizing: border-box;
  border: none;
  border-radius: 12px;
  background: none;
  font: inherit;
  font-size: 16px;
  color: ${(p) => (p.$past ? "var(--m-label-3)" : "var(--m-label)")};

  b {
    display: grid;
    place-items: center;
    min-width: 28px;
    height: 28px;
    box-sizing: border-box;
    border-radius: 14px;
    font-weight: ${(p) => (p.$today ? 700 : 450)};
    color: ${(p) => (p.$today ? "var(--m-on-accent)" : "inherit")};
    background: ${(p) => (p.$today ? "var(--m-accent)" : "none")};
  }

  &:is(button) {
    cursor: pointer;

    b {
      font-weight: 700;
    }

    @media (hover: hover) {
      &:hover {
        background: var(--m-fill);
      }
    }

    &[aria-pressed="true"] {
      background: var(--m-accent-soft);
    }
  }

  ${desk} {
    min-height: 58px;
    font-size: 15px;
  }
`;

const Dots = styled.span`
  display: flex;
  gap: 3px;
  height: 6px;

  i {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }

  ${desk} {
    &[data-has-sum] {
      display: none;
    }
  }
`;

const Sum = styled.span`
  display: none;

  ${desk} {
    display: block;
    max-width: 100%;
    overflow: hidden;
    font-size: 12px;
    line-height: 1.3;
    white-space: nowrap;
    text-overflow: ellipsis;
    color: var(--m-label-2);
  }
`;

interface GridProps {
  month: string;
  title: string;
  today: string;
  list: Planned[];
  selected: string;
  onSelect: (day: string) => void;
  /** Сума дня: «1 250 ₴»; порожньо, коли сум немає. */
  sumOf: (items: Planned[]) => string;
}

export function MonthGrid({ month, title, today, list, selected, onSelect, sumOf }: GridProps) {
  return (
    <Grid role="group" aria-label={`Календар: ${title}`}>
      {WEEK.map((name) => (
        <Weekday key={name} aria-hidden="true">
          {name}
        </Weekday>
      ))}
      {monthCells(month).map((day, n) => {
        if (!day) return <span key={`empty-${n}`} />;
        const items = list.filter((p) => p.day === day);
        const look = { $past: day < today, $today: day === today };
        const number = <b>{Number(day.slice(8))}</b>;
        if (items.length === 0) {
          return (
            <Cell key={day} {...look} aria-current={day === today ? "date" : undefined}>
              {number}
            </Cell>
          );
        }
        const sum = sumOf(items);
        const label = [nextDateText(day), `${items.length} ${plural(items.length, "запис", "записи", "записів")}`, sum].filter(Boolean).join(", ");
        return (
          <Cell
            as="button"
            type="button"
            key={day}
            {...look}
            aria-label={label}
            aria-current={day === today ? "date" : undefined}
            aria-pressed={selected === day}
            onClick={() => onSelect(selected === day ? "" : day)}
          >
            {number}
            <Dots data-has-sum={sum ? "" : undefined}>
              {[...new Set(items.map((p) => COLOR[p.kind]))].map((color) => (
                <i key={color} style={{ background: color }} />
              ))}
            </Dots>
            {sum && <Sum>{sum}</Sum>}
          </Cell>
        );
      })}
    </Grid>
  );
}
