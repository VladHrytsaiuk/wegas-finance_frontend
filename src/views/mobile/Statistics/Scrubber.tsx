import { type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { HiChevronRight } from "react-icons/hi2";
import styled from "styled-components";

// Графік під пальцем. Стовпчик дня вужчий за палець, тож влучати в нього не треба:
// торкання будь-де над ним або рух по графіку вибирає найближчий відрізок, а його
// цифри стоять над графіком, де палець їх не закриває.

const Frame = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Readout = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 56px;
  padding: 0 4px 0 14px;
  border-radius: 12px;
  background: var(--m-surface);
  font-size: 14px;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;
`;

const Words = styled.div`
  min-width: 0;
  padding: 7px 0;
  line-height: 1.35;

  strong {
    display: block;
    font-size: 17px;
    font-weight: 600;
    color: var(--m-label);
  }
`;

const Open = styled.button.attrs({ type: "button" })`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  min-height: 44px;
  padding: 0 8px;
  border: none;
  background: none;
  font: inherit;
  font-size: 15px;
  color: var(--m-accent);
  cursor: pointer;
`;

const Plot = styled.div`
  position: relative;
`;

const Touch = styled.div`
  position: absolute;
  inset: 0;
  border-radius: 8px;
  /* Рух убік вибирає день, угору й вниз сторінка гортається як завжди. */
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
`;

const Marker = styled.i`
  position: absolute;
  top: 0;
  bottom: 28px;
  border-radius: 4px;
  background: var(--m-label);
  opacity: 0.09;
  pointer-events: none;
`;

interface Props {
  count: number;
  /** Ширина шкали ліворуч і поле праворуч: між ними самі відрізки. */
  left: number;
  right?: number;
  /** Точки лінії стоять на краях, стовпчики — посередині своїх смуг. */
  points?: boolean;
  selected: number;
  onSelect: (index: number) => void;
  /** Що вибрано: дата й сума. */
  when?: string;
  amount?: ReactNode;
  onOpen?: () => void;
  /** Поки нічого не вибрано: загальні цифри цього графіка. */
  idle?: ReactNode;
  children: ReactNode;
}

export function Scrubber({ count, left, right = 0, points, selected, onSelect, when, amount, onOpen, idle, children }: Props) {
  const last = count - 1;
  const clamp = (i: number) => Math.min(last, Math.max(0, i));
  const pick = (e: PointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const part = (e.clientX - box.left - left) / (box.width - left - right);
    const index = clamp(points ? Math.round(part * last) : Math.floor(part * count));
    if (index !== selected) onSelect(index);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const from = selected < 0 ? count : selected;
    const next = { ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    onSelect(clamp(next));
  };
  const field = `(100% - ${left + right}px)`;

  return (
    <Frame>
      <Readout>
        {selected < 0 ? (
          <Words>{idle ?? "Торкніться графіка або проведіть по ньому пальцем"}</Words>
        ) : (
          <Words>
            {when}
            <strong>{amount}</strong>
          </Words>
        )}
        {selected >= 0 && onOpen && (
          <Open onClick={onOpen}>
            Операції
            <HiChevronRight size={18} aria-hidden="true" />
          </Open>
        )}
      </Readout>
      <Plot>
        {children}
        {selected >= 0 && (
          <Marker
            style={
              points
                ? { left: `calc(${left}px + ${field} * ${last ? selected / last : 0} - 1px)`, width: 2, opacity: 0.45 }
                : { left: `calc(${left}px + ${field} * ${selected / count})`, width: `calc(${field} / ${count})` }
            }
          />
        )}
        <Touch
          role="slider"
          tabIndex={0}
          aria-label="Дата на графіку"
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={selected < 0 ? last : selected}
          aria-valuetext={selected < 0 ? "Не вибрано" : when}
          onClick={pick}
          onPointerMove={(e) => (e.pointerType !== "mouse" || e.buttons === 1) && pick(e)}
          onKeyDown={onKeyDown}
        />
      </Plot>
    </Frame>
  );
}
