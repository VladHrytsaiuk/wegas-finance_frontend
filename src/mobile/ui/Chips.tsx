import { useLayoutEffect, useRef, type HTMLAttributes } from "react";
import styled from "styled-components";

import { desk } from "../../desktop/pane";
import { useRoving } from "./keyboard";

// Чіпи-фільтри: рядок, що гортається вбік, і сам чіп.

const ScrollRow = styled.div`
  display: flex;
  gap: 8px;
  margin: 0 calc(-1 * var(--m-gutter));
  padding: 4px var(--m-gutter);
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-padding: 0 var(--m-gutter);

  /* Мишею вбік не гортають: на ПК чіпи просто переносяться. */
  ${desk} {
    flex-wrap: wrap;
    overflow-x: visible;
  }
`;

/** Обраний чіп завжди видно: якщо він за краєм, рядок сам прокручується до нього. */
export function ChipRow(props: HTMLAttributes<HTMLDivElement>) {
  const { ref: row, onKeyDown } = useRoving<HTMLDivElement>();
  const shown = useRef<string | null>(null);

  useLayoutEffect(() => {
    const active = row.current?.querySelector('[aria-pressed="true"]');
    const key = active?.textContent ?? null;
    if (key === shown.current) return;
    shown.current = key;
    if (!row.current || !active) return;
    const box = row.current.getBoundingClientRect();
    const chip = active.getBoundingClientRect();
    if (chip.left < box.left || chip.right > box.right) {
      row.current.scrollBy({ left: chip.left - box.left - (box.width - chip.width) / 2, behavior: "instant" });
    }
  });

  return <ScrollRow ref={row} onKeyDown={onKeyDown} {...props} />;
}

const Wrapped = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

export function WrapRow(props: HTMLAttributes<HTMLDivElement>) {
  return <Wrapped {...useRoving<HTMLDivElement>()} {...props} />;
}

export const Chip = styled.button.attrs<{ $active: boolean }>((p) => ({
  type: "button",
  "aria-pressed": p.$active,
}))<{ $active: boolean }>`
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: 10px;
  font: inherit;
  font-size: 15px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  color: ${(p) => (p.$active ? "var(--m-on-accent)" : "var(--m-label)")};
  background: ${(p) => (p.$active ? "var(--m-accent)" : "var(--m-field)")};

  /* Чіп 36px, а зона дотику — 44px. */
  &::after {
    content: "";
    position: absolute;
    inset: -4px 0;
  }

  &:active {
    opacity: 0.8;
  }

  ${desk} {
    height: 32px;
    padding: 0 12px;
    font-size: 14px;

    &::after {
      inset: 0;
    }

    &:hover {
      filter: brightness(${(p) => (p.$active ? 1.08 : 0.97)});
    }
  }
`;
