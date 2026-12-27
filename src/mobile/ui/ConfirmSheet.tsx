import { useRef } from "react";
import { Drawer } from "vaul";
import styled from "styled-components";

import { desk } from "../../desktop/pane";
import { useIsMobile } from "../../hooks/useIsMobile";
import { dialogIn, dialogOut } from "./dialogMotion";
import { useReturnFocus, useRoving } from "./keyboard";

// Аркуш дій iOS: пояснення і кнопки знизу, «Скасувати» окремо. Лежить вище за
// повноекранне фото (1100), щоб підтвердження видалення фото було видно.

const Overlay = styled(Drawer.Overlay)`
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: var(--m-overlay);
`;

const Content = styled(Drawer.Content)`
  position: fixed;
  left: 8px;
  right: 8px;
  bottom: calc(env(safe-area-inset-bottom) + 8px);
  z-index: 1200;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-family: var(--m-font);
  outline: none;
  max-height: calc(100dvh - env(safe-area-inset-top) - 24px);

  ${desk} {
    inset: 0;
    margin: auto;
    width: 360px;
    height: fit-content;
    gap: 0;
    border-radius: 16px;
    overflow: hidden;
    background: var(--m-card);
    box-shadow: 0 24px 64px rgba(12, 20, 16, 0.22);

    &::after {
      display: none !important;
    }

    &[data-state="open"] {
      animation: ${dialogIn} 160ms ease-out !important;
    }

    &[data-state="closed"] {
      animation: ${dialogOut} 120ms ease-in forwards !important;
    }
  }
`;

const Card = styled.div`
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: var(--m-radius-group);
  background: var(--m-card);

  ${desk} {
    border-radius: 0;

    & + & {
      border-top: 1px solid var(--m-separator);
    }
  }
`;

const Message = styled(Drawer.Title)`
  margin: 0;
  padding: 14px 16px;
  text-align: center;
  font-size: 15px;
  font-weight: 400;
  line-height: 1.4;
  color: var(--m-label-2);

  ${desk} {
    padding: 22px 24px 18px;
    color: var(--m-label);
  }
`;

const Action = styled.button<{ $destructive?: boolean; $bold?: boolean }>`
  display: block;
  width: 100%;
  min-height: 54px;
  border: none;
  border-top: 1px solid var(--m-separator);
  background: none;
  font: inherit;
  font-size: 17px;
  font-weight: ${(p) => (p.$bold ? 600 : 400)};
  color: ${(p) => (p.$destructive ? "var(--m-danger)" : "var(--m-accent)")};
  cursor: pointer;

  &:first-child {
    border-top: none;
  }

  &:disabled {
    color: var(--m-label-3);
  }

  ${desk} {
    min-height: 46px;
    font-size: 15px;

    &:hover:not(:disabled) {
      background: var(--m-surface);
    }
  }
`;

export interface ConfirmAction {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
}

interface ConfirmSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  message: string;
  actions: ConfirmAction[];
  disabled?: boolean;
  cancelLabel?: string;
}

export function ConfirmSheet({ open, onOpenChange, message, actions, disabled, cancelLabel = "Скасувати" }: ConfirmSheetProps) {
  const isMobile = useIsMobile();
  const returnFocus = useReturnFocus(open);
  const cancel = useRef<HTMLButtonElement>(null);
  const list = useRoving<HTMLDivElement>();
  // Enter одразу після відкриття не має нічого видаляти: тоді першим стоїть «Скасувати».
  const focusSafe = () => {
    if (isMobile) return;
    const first = actions[0] && !actions[0].destructive && !disabled ? list.ref.current?.querySelector("button") : null;
    (first ?? cancel.current)?.focus();
  };
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} handleOnly={!isMobile}>
      <Drawer.Portal>
        <Overlay />
        <Content aria-describedby={undefined} onOpenAutoFocus={focusSafe} onCloseAutoFocus={returnFocus}>
          <Card {...list}>
            <Message>{message}</Message>
            {actions.map((action) => (
              <Action
                key={action.label}
                type="button"
                $destructive={action.destructive}
                disabled={disabled}
                onClick={() => {
                  action.onSelect();
                  onOpenChange(false);
                }}
              >
                {action.label}
              </Action>
            ))}
          </Card>
          <Card>
            <Action ref={cancel} type="button" tabIndex={0} $bold onClick={() => onOpenChange(false)}>
              {cancelLabel}
            </Action>
          </Card>
        </Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
