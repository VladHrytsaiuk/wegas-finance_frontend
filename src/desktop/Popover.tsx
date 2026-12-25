import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import styled from "styled-components";

import { useRoving } from "../mobile/ui/keyboard";

// Невелике вікно під кнопкою. Кнопка й вікно лежать в одному блоці
// position: relative; клік повз, Esc або вихід фокуса закривають його.

const Box = styled.div<{ $align: "left" | "right"; $width: number }>`
  position: absolute;
  top: calc(100% + 6px);
  ${(p) => p.$align}: 0;
  z-index: 40;
  width: ${(p) => p.$width}px;
  max-height: min(560px, 70dvh);
  overflow-y: auto;
  padding: 6px;
  box-sizing: border-box;
  border-radius: 14px;
  border: 1px solid var(--m-separator);
  background: var(--m-card);
  color: var(--m-label);
  box-shadow: 0 16px 40px rgba(12, 20, 16, 0.16);
`;

interface PopoverProps {
  open: boolean;
  onClose: () => void;
  /** Блок із кнопкою: клік у ньому не вважається кліком повз. */
  anchor: RefObject<HTMLElement | null>;
  label: string;
  align?: "left" | "right";
  width?: number;
  children: ReactNode;
}

export function Popover({ open, onClose, anchor, label, align = "left", width = 260, children }: PopoverProps) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    // Safari не ставить фокус на кнопку після кліку, тож шукаємо її самі.
    const trigger = anchor.current?.querySelector<HTMLElement>("[aria-expanded]");
    const first =
      box.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? box.current?.querySelector<HTMLElement>("button, input");
    first?.focus({ preventScroll: true });
    let clickedAway = false;
    const onDown = (e: MouseEvent) => {
      if (anchor.current?.contains(e.target as Node)) return;
      clickedAway = true;
      close.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close.current();
      trigger?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey, true);
      // Обраний пункт зник разом із вікном: фокус повертається на кнопку.
      if (!clickedAway && document.activeElement === document.body) trigger?.focus({ preventScroll: true });
    };
  }, [open, anchor]);

  if (!open) return null;
  return (
    <Box ref={box} role="group" aria-label={label} data-popover="" $align={align} $width={width}>
      {children}
    </Box>
  );
}

/** Список пунктів: ходять стрілками, Tab іде далі, до полів під списком. */
export function PopoverList({ children }: { children: ReactNode }) {
  return <div {...useRoving<HTMLDivElement>()}>{children}</div>;
}

export const PopoverItem = styled.button.attrs({ type: "button" })`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: 36px;
  padding: 0 10px;
  border: none;
  border-radius: 9px;
  background: none;
  font: inherit;
  font-size: 14px;
  text-align: left;
  color: var(--m-label);
  cursor: pointer;

  &:hover {
    background: var(--m-surface);
  }

  &[aria-pressed="true"] {
    font-weight: 600;
    color: var(--m-accent);
  }
`;
