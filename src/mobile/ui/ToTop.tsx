import { useEffect, useRef, useState } from "react";
import { HiArrowUp } from "react-icons/hi2";
import styled from "styled-components";

import { desk } from "../../desktop/pane";
import { useConnectionProblem } from "../useConnectionProblem";

// «Нагору» для довгих списків: зʼявляється, коли прокрутили більше ніж на екран.
// Стоїть посередині: праворуч вона закривала б суми.

const Place = styled.div<{ $lifted: boolean }>`
  position: fixed;
  left: 0;
  right: 0;
  /* Смужка «Немає звʼязку» займає місце над вкладками: стаємо вище за неї. */
  bottom: calc(var(--m-tabbar-h) + env(safe-area-inset-bottom) + ${(p) => (p.$lifted ? 72 : 12)}px);
  z-index: 40;
  display: flex;
  justify-content: center;
  pointer-events: none;

  /* На ПК список лежить у колонці: кнопка тримається її низу, а не вікна. */
  ${desk} {
    position: sticky;
    left: auto;
    right: auto;
    bottom: 20px;
    height: 0;
    margin-top: -24px;
    align-items: flex-end;
  }
`;

const Button = styled.button<{ $shown: boolean }>`
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  flex-shrink: 0;
  padding: 0;
  border: 1px solid var(--m-separator);
  border-radius: 50%;
  background: var(--m-card);
  color: var(--m-accent);
  box-shadow: 0 4px 16px rgba(12, 20, 16, 0.16);
  cursor: pointer;
  opacity: ${(p) => (p.$shown ? 1 : 0)};
  visibility: ${(p) => (p.$shown ? "visible" : "hidden")};
  pointer-events: ${(p) => (p.$shown ? "auto" : "none")};
  transition:
    opacity 160ms ease-out,
    visibility 160ms;

  &:active {
    background: var(--m-surface);
  }

  ${desk} {
    width: 42px;
    height: 42px;

    &:hover {
      background: var(--m-surface);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

export function ToTop() {
  const place = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLElement | null>(null);
  const [shown, setShown] = useState(false);
  const { failed } = useConnectionProblem();

  useEffect(() => {
    const box = place.current?.closest<HTMLElement>("[data-pane], main");
    if (!box) return;
    scroller.current = box;
    const update = () => setShown(box.scrollTop > box.clientHeight);
    update();
    box.addEventListener("scroll", update, { passive: true });
    return () => box.removeEventListener("scroll", update);
  }, []);

  const go = () => {
    const box = scroller.current;
    if (!box) return;
    // Кнопка зараз сховається: фокус лишаємо в списку, а не губимо.
    if (!box.hasAttribute("tabindex")) box.tabIndex = -1;
    box.focus({ preventScroll: true });
    box.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <Place ref={place} $lifted={failed}>
      <Button type="button" $shown={shown} aria-label="Нагору" title="Нагору" onClick={go}>
        <HiArrowUp size={21} aria-hidden="true" />
      </Button>
    </Place>
  );
}
