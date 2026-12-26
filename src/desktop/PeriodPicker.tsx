import { useEffect, useRef, useState } from "react";
import { HiCheck, HiChevronDown, HiChevronLeft, HiChevronRight } from "react-icons/hi2";
import styled from "styled-components";

import { PERIODS, type CustomRange, type PeriodKey, type Range } from "../views/mobile/Statistics/statistics";
import { Popover, PopoverItem, PopoverList } from "./Popover";
import { neighbourPeriod, periodTitle, rangeToCustom, type Neighbour } from "./period";

const Wrap = styled.div`
  position: relative;
  display: inline-flex;
  height: 36px;
  border-radius: 11px;
  background: var(--m-fill);
`;

const Step = styled.button.attrs({ type: "button" })`
  display: grid;
  place-items: center;
  width: 34px;
  padding: 0;
  border: none;
  border-radius: 11px;
  background: none;
  color: var(--m-label-2);
  cursor: pointer;

  &:hover {
    background: var(--m-surface-2);
    color: var(--m-label);
  }
`;

const Current = styled.button.attrs({ type: "button" })`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 148px;
  padding: 0 12px;
  border: none;
  border-radius: 11px;
  background: none;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  color: var(--m-label);
  cursor: pointer;

  &:hover {
    background: var(--m-surface-2);
  }
`;

const Custom = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 6px;
  padding: 10px 10px 8px;
  border-top: 1px solid var(--m-separator);

  .day {
    grid-column: 1 / -1;
  }

  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
    color: var(--m-label-2);
  }

  input {
    width: 100%;
    height: 34px;
    padding: 0 8px;
    box-sizing: border-box;
    border: none;
    border-radius: 9px;
    background: var(--m-fill);
    font: inherit;
    font-size: 14px;
    color: var(--m-label);
    outline: none;
  }

  input:focus-visible {
    box-shadow: inset 0 0 0 2px var(--m-accent) !important;
  }
`;

const Mismatch = styled.p`
  grid-column: 1 / -1;
  margin: 0;
  font-size: 13px;
  line-height: 1.35;
  color: var(--m-danger);
`;

/** Поки рік набирають, поле віддає дати на кшталт 0002-05-01: чекаємо повного року. */
const complete = (date: string) => Number(date.slice(0, 4)) >= 2000;

/** Свої дати завжди на видноті. Період міняється, щойно обидві дати мають сенс. */
function OwnDates({ initial, onCustom }: { initial: CustomRange; onCustom: (range: CustomRange) => void }) {
  const [draft, setDraft] = useState(initial);
  const latest = useRef(initial);
  const reversed = complete(draft.from) && complete(draft.to) && draft.from > draft.to;

  const [day, setDay] = useState(initial.from === initial.to ? initial.from : "");

  const change = (patch: Partial<CustomRange>) => {
    const next = { ...latest.current, ...patch };
    // Обрали лише початок — кінцем вважаємо сьогодні.
    if (patch.from && complete(patch.from) && !next.to) next.to = rangeToCustom({ from: Date.now(), to: Date.now() }).to;
    latest.current = next;
    setDraft(next);
    setDay(next.from === next.to ? next.from : "");
    if (complete(next.from) && complete(next.to) && next.from <= next.to) onCustom(next);
  };

  return (
    <Custom>
      <label className="day">
        Один день
        <input
          type="date"
          value={day}
          onChange={(e) => {
            const date = e.target.value;
            if (complete(date)) change({ from: date, to: date });
            else setDay(date);
          }}
        />
      </label>
      <label>
        Від
        <input type="date" value={draft.from} aria-invalid={reversed} onChange={(e) => change({ from: e.target.value })} />
      </label>
      <label>
        До
        <input type="date" value={draft.to} aria-invalid={reversed} onChange={(e) => change({ to: e.target.value })} />
      </label>
      {reversed && <Mismatch role="alert">«Від» пізніше за «До». Виправте одну з дат.</Mismatch>}
    </Custom>
  );
}

interface PeriodPickerProps {
  period: PeriodKey;
  range: Range;
  onPeriod: (key: PeriodKey) => void;
  onCustom: (range: CustomRange) => void;
  align?: "left" | "right";
}

export function PeriodPicker({ period, range, onPeriod, onCustom, align }: PeriodPickerProps) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLDivElement>(null);
  const prev = neighbourPeriod(period, range, -1);
  const next = neighbourPeriod(period, range, 1);
  const dates = rangeToCustom(range);
  const step = (to: Neighbour) => {
    setOpen(false);
    onCustom(to.range);
  };
  // Дійшли до поточного місяця — стрілки «далі» вже немає, фокус лишається поруч.
  const hadNext = useRef(!!next);
  useEffect(() => {
    if (hadNext.current && !next && document.activeElement === document.body) {
      anchor.current?.querySelector<HTMLElement>("[aria-expanded]")?.focus();
    }
    hadNext.current = !!next;
  });

  return (
    <Wrap ref={anchor}>
      {prev && (
        <Step aria-label={`Показати: ${prev.title}`} title={prev.title} onClick={() => step(prev)}>
          <HiChevronLeft size={16} aria-hidden="true" />
        </Step>
      )}
      <Current aria-expanded={open} aria-label={`Період: ${periodTitle(period, range)}`} onClick={() => setOpen(!open)}>
        {periodTitle(period, range)}
        <HiChevronDown size={13} aria-hidden="true" />
      </Current>
      {next && (
        <Step aria-label={`Показати: ${next.title}`} title={next.title} onClick={() => step(next)}>
          <HiChevronRight size={16} aria-hidden="true" />
        </Step>
      )}

      <Popover open={open} onClose={() => setOpen(false)} anchor={anchor} label="Період" align={align} width={296}>
        <PopoverList>
          {PERIODS.map((p) => (
            <PopoverItem
              key={p.key}
              aria-pressed={period === p.key}
              onClick={() => {
                onPeriod(p.key);
                setOpen(false);
              }}
            >
              {p.label}
              {period === p.key && <HiCheck size={16} aria-hidden="true" />}
            </PopoverItem>
          ))}
        </PopoverList>
        <OwnDates initial={period === "all" ? { from: "", to: "" } : dates} onCustom={onCustom} />
      </Popover>
    </Wrap>
  );
}
