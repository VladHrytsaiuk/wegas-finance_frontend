import { useEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { Drawer } from "vaul";
import styled from "styled-components";

import { desk } from "../../desktop/pane";
import { useIsMobile } from "../../hooks/useIsMobile";
import { dialogIn, dialogOut } from "./dialogMotion";
import { focusFirst, listKeys, markFirstMatch, useReturnFocus } from "./keyboard";
import { useKeyboardInset } from "./useKeyboardInset";

// Нижня панель: тягнеться вниз, щоб закрити; вкладені панелі (вибір
// категорії, рахунку) відкриваються поверх і зсувають попередню.
// На ПК та сама панель — діалог по центру: закривається Esc або кліком повз.

// Однаковий z-index у всіх панелей: порядок задає DOM, тож вкладена панель
// разом зі своїм затемненням лягає поверх батьківської, а не під неї.
const Overlay = styled(Drawer.Overlay)`
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: var(--m-overlay);
`;

const Content = styled(Drawer.Content)<{ $wide?: boolean }>`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - var(--m-keyboard, 0px) - env(safe-area-inset-top) - 12px);
  border-radius: var(--m-radius-card) var(--m-radius-card) 0 0;
  background: var(--m-bg);
  color: var(--m-label);
  font-family: var(--m-font);
  -webkit-font-smoothing: antialiased;
  outline: none;

  /* Над клавіатурою; !important — бо vaul пише свої значення просто в елемент. */
  @media (max-width: 767px) {
    bottom: var(--m-keyboard-bottom, 0px) !important;
    height: auto !important;
  }

  ${desk} {
    inset: 0;
    margin: auto;
    width: min(${(p) => (p.$wide ? 640 : 480)}px, calc(100vw - 48px));
    height: fit-content;
    max-height: min(780px, calc(100dvh - 64px));
    border-radius: 16px;
    overflow: hidden;
    box-shadow: 0 24px 64px rgba(12, 20, 16, 0.22);

    /* vaul домальовує тло під нижньою панеллю; діалогу воно не треба. */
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

const Grabber = styled.div`
  display: flex;
  justify-content: center;
  padding-top: 8px;

  &::before {
    content: "";
    width: 36px;
    height: 5px;
    border-radius: 3px;
    background: var(--m-surface-2);
  }

  ${desk} {
    display: none;
  }
`;

const Header = styled.div`
  display: grid;
  /* Заголовок по центру; на вузькому екрані зсувається, а не обрізається. */
  grid-template-columns: minmax(auto, 1fr) auto minmax(auto, 1fr);
  align-items: center;
  gap: 8px;
  min-height: 48px;
  padding: 0 var(--m-gutter);

  ${desk} {
    min-height: 56px;
  }
`;

const Title = styled(Drawer.Title)`
  margin: 0;
  font-size: 17px;
  font-weight: 650;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

// Явний tabIndex потрібен Safari: без нього Tab там обходить кнопки.
export const SheetTextButton = styled.button.attrs({ tabIndex: 0 })<{ $bold?: boolean }>`
  justify-self: start;
  min-height: 44px;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 16px;
  font-weight: ${(p) => (p.$bold ? 600 : 400)};
  color: var(--m-accent);
  cursor: pointer;

  &:disabled {
    color: var(--m-label-3);
  }

  ${desk} {
    font-size: 15px;
  }
`;

const Trailing = styled.div`
  justify-self: end;
`;

const Body = styled.div`
  flex: 1;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 12px var(--m-gutter) 20px;

  /* У прокручуваній колонці блоки з overflow: hidden інакше стискаються
     й обрізають свої рядки (у Safari зникали «Дата» й «Нотатка»). */
  & > * {
    flex-shrink: 0;
  }

  /* Висота діалогу йде від вмісту, тож тіло не може починатися з нуля. */
  ${desk} {
    flex: 0 1 auto;
    padding-top: 4px;
  }
`;

const Footer = styled.div`
  padding: 12px var(--m-gutter) calc(env(safe-area-inset-bottom) + 12px);
  border-top: 1px solid var(--m-separator);
  background: var(--m-bg);
`;

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  /** Кнопка справа в шапці (напр. «Готово»). */
  trailing?: ReactNode;
  footer?: ReactNode;
  /** Вкладена панель поверх іншої. */
  nested?: boolean;
  /** Кнопка «Скасувати»; без обробника просто закриває панель. */
  onCancel?: () => void;
  /** Інший напис замість «Скасувати»: коли справу вже зроблено. */
  cancelLabel?: string;
  /** Без «Скасувати» — коли зміни застосовуються одразу і скасовувати нічого. */
  hideCancel?: boolean;
  /** На ПК — ширший діалог (форми з таблицею товарів). */
  wide?: boolean;
  /** Enter, коли головна кнопка ще неактивна: перейти до того, чого бракує. */
  onIncomplete?: () => void;
  /** Поле, з якого починають на телефоні: отримує фокус, щойно панель відкрилась. */
  firstField?: RefObject<HTMLElement | null>;
}

export function Sheet({ open, onOpenChange, title, children, trailing, footer, nested, onCancel, cancelLabel = "Скасувати", hideCancel, wide, onIncomplete, firstField }: SheetProps) {
  const isMobile = useIsMobile();
  const bodyRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const trailingRef = useRef<HTMLDivElement>(null);
  const returnFocus = useReturnFocus(open);
  useKeyboardInset(open && isMobile, bodyRef);

  useEffect(() => {
    if (!isMobile) markFirstMatch(bodyRef.current);
  });

  // На ПК Enter у полі зберігає форму, як звикли; Cmd/Ctrl+Enter — звідки завгодно.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isMobile || e.defaultPrevented || e.nativeEvent.isComposing) return;
    // Події вкладеної панелі теж спливають сюди: реагуємо лише на свої поля.
    const target = e.target as HTMLElement;
    if (!e.currentTarget.contains(target)) return;
    const anywhere = e.key === "Enter" && (e.metaKey || e.ctrlKey);
    if (!anywhere && bodyRef.current && listKeys(e, bodyRef.current)) {
      e.preventDefault();
      return;
    }
    if (e.key !== "Enter") return;
    const isField = target instanceof HTMLInputElement && !["search", "checkbox", "file"].includes(target.type);
    if (!isField && !anywhere) return;
    // «Готово» в шапці головніше за кнопку внизу: там тоді «Скинути».
    const done = anywhere ? trailingRef.current?.querySelector<HTMLButtonElement>("button") : null;
    const button = done ?? footerRef.current?.querySelector<HTMLButtonElement>("button");
    if (!button) return;
    e.preventDefault();
    if (button.disabled) onIncomplete?.();
    else button.click();
  };

  const Root = nested ? Drawer.NestedRoot : Drawer.Root;
  return (
    <Root open={open} onOpenChange={onOpenChange} handleOnly={!isMobile} repositionInputs={isMobile}>
      <Drawer.Portal>
        <Overlay />
        <Content
          aria-describedby={undefined}
          $wide={wide}
          onKeyDown={onKeyDown}
          onOpenAutoFocus={() => {
            if (isMobile) firstField?.current?.focus({ preventScroll: true });
            else if (bodyRef.current) focusFirst(bodyRef.current);
          }}
          onCloseAutoFocus={returnFocus}
        >
          <Grabber aria-hidden="true" />
          <Header>
            {hideCancel ? (
              <span />
            ) : (
              <SheetTextButton type="button" onClick={onCancel ?? (() => onOpenChange(false))}>
                {cancelLabel}
              </SheetTextButton>
            )}
            <Title>{title}</Title>
            <Trailing ref={trailingRef}>{trailing}</Trailing>
          </Header>
          <Body ref={bodyRef} tabIndex={-1} style={{ outline: "none" }}>{children}</Body>
          {footer && <Footer ref={footerRef}>{footer}</Footer>}
        </Content>
      </Drawer.Portal>
    </Root>
  );
}

export const PrimaryButton = styled.button.attrs({ tabIndex: 0 })`
  width: 100%;
  min-height: 52px;
  padding: 6px 16px;
  border: none;
  border-radius: var(--m-radius-group);
  font: inherit;
  font-size: 17px;
  font-weight: 600;
  color: var(--m-on-accent);
  background: var(--m-accent);
  cursor: pointer;

  &:active {
    opacity: 0.85;
  }

  &:disabled {
    color: var(--m-label-2);
    background: var(--m-surface-2);
    opacity: 1;
    cursor: default;
  }

  ${desk} {
    min-height: 44px;
    font-size: 15px;
    border-radius: 11px;

    /* На широкому екрані кнопка на всю ширину виглядає як смуга. */
    [data-pane] & {
      max-width: 340px;
    }

    &:hover:not(:disabled) {
      filter: brightness(1.08);
    }
  }
`;
