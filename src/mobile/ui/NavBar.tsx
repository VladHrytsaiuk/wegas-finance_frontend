import type { ReactNode } from "react";
import { HiChevronLeft, HiXMark } from "react-icons/hi2";
import styled from "styled-components";

import { desk, usePane } from "../../desktop/pane";

// Верхня панель вкладеного екрана: «‹ Назад» зліва, дія справа. Висота однакова
// всюди, хоч би що стояло праворуч. На ПК список видно поруч, тож «Назад»
// лишається тільки на глибших екранах, а дії стають у рядок із заголовком.

const Bar = styled.header`
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: calc(var(--m-navbar-h) + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) var(--m-gutter) 0 calc(var(--m-gutter) - 8px);
  box-sizing: border-box;
  background: var(--m-bg);
`;

const Floating = styled.div`
  position: sticky;
  top: 0;
  z-index: 10;
  height: 0;
  display: flex;
  justify-content: flex-end;
  padding: 0 var(--m-gutter);

  & > div {
    height: 44px;
    margin-top: 13px;
  }
`;

const Back = styled.button`
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 44px;
  min-height: 44px;
  padding: 0 8px 0 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 16px;
  color: var(--m-accent);
  cursor: pointer;
`;

const Trailing = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;

  ${desk} {
    gap: 16px;
  }
`;

export const NavButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 16px;
  color: var(--m-accent);
  cursor: pointer;

  &:active {
    opacity: 0.6;
  }

  &:disabled {
    color: var(--m-label-3);
  }

  ${desk} {
    font-size: 15px;
  }
`;

interface NavBarProps {
  backLabel: string;
  onBack: () => void;
  trailing?: ReactNode;
}

export function NavBar({ backLabel, onBack, trailing }: NavBarProps) {
  const pane = usePane();
  if (pane.kind === "list" || pane.kind === "page" || (pane.kind === "detail" && !pane.back))
    return trailing ? (
      <Floating data-floating="">
        <Trailing>{trailing}</Trailing>
      </Floating>
    ) : null;
  const isPanel = pane.kind === "panel";
  return (
    <Bar>
      <Back type="button" onClick={onBack}>
        {isPanel ? <HiXMark size={20} aria-hidden="true" /> : <HiChevronLeft size={22} aria-hidden="true" />}
        {isPanel ? "Закрити" : backLabel}
      </Back>
      <Trailing>{trailing}</Trailing>
    </Bar>
  );
}
