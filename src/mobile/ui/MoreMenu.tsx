import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { HiOutlineEllipsisHorizontalCircle, HiOutlineTrash } from "react-icons/hi2";
import styled, { keyframes } from "styled-components";

import { desk } from "../../desktop/pane";
import { ConfirmSheet } from "./ConfirmSheet";
import { useRoving } from "./keyboard";
import { NavButton } from "./NavBar";

// «⋯» у шапці: усі дії екрана в одному меню просто біля кнопки. Меню з одним
// пунктом не буває: єдина дія стає кнопкою сама.

export interface MenuAction {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  destructive?: boolean;
  /** Спершу перепитати: що станеться. */
  confirm?: string;
  /** Дія є, але зараз неможлива: чому. */
  blocked?: string;
}

const appear = keyframes`
  from { opacity: 0; transform: scale(0.96); }
  to { opacity: 1; transform: none; }
`;

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1150;
`;

const Menu = styled.div`
  position: fixed;
  z-index: 1151;
  width: max-content;
  min-width: 220px;
  max-width: min(300px, calc(100vw - 24px));
  padding: 6px;
  box-sizing: border-box;
  border: 1px solid var(--m-separator);
  border-radius: 16px;
  background: var(--m-card);
  color: var(--m-label);
  font-family: var(--m-font);
  box-shadow: 0 16px 40px rgba(12, 20, 16, 0.22);
  animation: ${appear} 130ms ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Item = styled.button.attrs({ type: "button", role: "menuitem" })<{ $destructive?: boolean }>`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 48px;
  padding: 6px 12px;
  border: none;
  border-radius: 11px;
  background: none;
  font: inherit;
  font-size: 16px;
  line-height: 1.3;
  text-align: left;
  color: ${(p) => (p.$destructive ? "var(--m-danger)" : "var(--m-label)")};
  cursor: pointer;

  svg {
    flex-shrink: 0;
  }

  small {
    display: block;
    font-size: 13px;
  }

  @media (hover: hover) {
    &:hover:not(:disabled) {
      background: var(--m-surface);
    }
  }

  &:active:not(:disabled) {
    background: var(--m-surface-2);
  }

  &:disabled {
    color: var(--m-label-2);
    cursor: default;
  }

  ${desk} {
    min-height: 40px;
    font-size: 15px;
  }
`;

interface Props {
  /** Для чого меню: «Дії з рахунком». */
  label: string;
  actions: MenuAction[];
  disabled?: boolean;
}

export function MoreMenu({ label, actions, disabled }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const [asking, setAsking] = useState<MenuAction | null>(null);
  const [askOpen, setAskOpen] = useState(false);

  const run = (action: MenuAction) => {
    // Діалог, який зараз відкриється, поверне фокус сюди.
    button.current?.focus({ preventScroll: true });
    setPlace(null);
    if (!action.confirm) return action.onSelect();
    setAsking(action);
    setAskOpen(true);
  };

  const open = () => {
    const at = button.current?.getBoundingClientRect();
    if (!at) return;
    const right = Math.max(12, window.innerWidth - at.right);
    const below = window.innerHeight - at.bottom > actions.length * 60 + 24;
    setPlace(below ? { right, top: at.bottom + 4, transformOrigin: "top right" } : { right, bottom: window.innerHeight - at.top + 4, transformOrigin: "bottom right" });
  };

  const only = actions.length === 1 ? actions[0] : null;
  if (actions.length === 0) return null;
  return (
    <>
      {only ? (
        <NavButton ref={button} type="button" aria-label={only.destructive ? only.label : undefined} disabled={disabled || !!only.blocked} onClick={() => run(only)}>
          {only.destructive ? <HiOutlineTrash size={23} aria-hidden="true" /> : only.label}
        </NavButton>
      ) : (
        <NavButton ref={button} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={!!place} disabled={disabled} onClick={open}>
          <HiOutlineEllipsisHorizontalCircle size={26} aria-hidden="true" />
        </NavButton>
      )}
      {place &&
        createPortal(
          <MenuList
            label={label}
            actions={actions}
            place={place}
            onRun={run}
            onClose={() => {
              setPlace(null);
              button.current?.focus({ preventScroll: true });
            }}
          />,
          document.body,
        )}
      <ConfirmSheet
        open={askOpen}
        onOpenChange={setAskOpen}
        message={asking?.confirm ?? ""}
        actions={asking ? [{ label: asking.label, destructive: asking.destructive, onSelect: asking.onSelect }] : []}
      />
    </>
  );
}

function MenuList({ label, actions, place, onRun, onClose }: { label: string; actions: MenuAction[]; place: CSSProperties; onRun: (action: MenuAction) => void; onClose: () => void }) {
  const { ref, onKeyDown } = useRoving<HTMLDivElement>();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useLayoutEffect(() => {
    ref.current?.querySelector<HTMLElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "Tab") return;
      // Esc закриває лише меню, а не панель під ним.
      e.preventDefault();
      e.stopPropagation();
      close.current();
    };
    const onResize = () => close.current();
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onResize);
    };
  }, [ref]);

  return (
    <>
      <Backdrop onClick={onClose} />
      <Menu ref={ref} role="menu" aria-label={label} style={place} onKeyDown={onKeyDown}>
        {actions.map((action) => (
          <Item key={action.label} $destructive={action.destructive} disabled={!!action.blocked} onClick={() => onRun(action)}>
            {action.icon}
            <span>
              {action.label}
              {action.blocked && <small>{action.blocked}</small>}
            </span>
          </Item>
        ))}
      </Menu>
    </>
  );
}
