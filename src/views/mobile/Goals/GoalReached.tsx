import { useEffect, useRef } from "react";
import styled from "styled-components";

import { Hasyk } from "../../../mobile/ui/Hasyk";

// Ціль закрито: свято на весь екран, один раз на ціль. Рідний <dialog> сам
// тримає фокус усередині й закривається клавішею Esc.

const Screen = styled.dialog`
  width: 100%;
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: calc(env(safe-area-inset-top) + 24px) 24px calc(env(safe-area-inset-bottom) + 16px);
  box-sizing: border-box;
  border: none;
  background: var(--m-brand);
  color: var(--m-on-brand);
  font-family: var(--m-font);
  text-align: center;
  overflow-y: auto;

  &[open] {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  &::backdrop {
    background: var(--m-brand);
  }
`;

const Words = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;

  h1 {
    margin: 0;
    max-width: 12em;
    font-size: clamp(32px, 9.5vw, 48px);
    line-height: 1.1;
    font-weight: 800;
    letter-spacing: -0.03em;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }

  p {
    margin: 0;
    max-width: 24em;
    font-size: 17px;
    line-height: 1.45;
    color: var(--m-on-brand-2);
    text-wrap: balance;
  }
`;

const Buttons = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  max-width: 380px;
  margin-top: 24px;
`;

const Button = styled.button.attrs({ type: "button" })<{ $main?: boolean }>`
  min-height: 52px;
  padding: 8px 16px;
  border: none;
  border-radius: 14px;
  background: ${(p) => (p.$main ? "#ffffff" : "none")};
  color: ${(p) => (p.$main ? "var(--m-brand)" : "var(--m-on-brand)")};
  font: inherit;
  font-size: 17px;
  font-weight: 600;
  cursor: pointer;

  &:active {
    opacity: 0.8;
  }

  &:focus-visible {
    outline: 2px solid var(--m-brand-button);
    outline-offset: 2px;
  }
`;

interface GoalReachedProps {
  name: string;
  amount: string;
  onClose: () => void;
  /** Є рахунок, з якого гроші можна забрати. */
  onTake?: () => void;
  onNewGoal: () => void;
}

export function GoalReached({ name, amount, onClose, onTake, onNewGoal }: GoalReachedProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
  }, []);

  return (
    <Screen ref={dialog} aria-labelledby="goal-reached" onClose={onClose}>
      <Words>
        <Hasyk pose="tsil" width={280} plays={3} />
        <h1 id="goal-reached">{name}: є!</h1>
        <p>Зібрали {amount}. Хатка стала вищою на одну колоду.</p>
      </Words>
      <Buttons>
        {onTake && (
          <Button $main onClick={onTake}>
            Забрати на покупку
          </Button>
        )}
        <Button $main={!onTake} onClick={onNewGoal}>
          Нова ціль
        </Button>
        <Button onClick={onClose}>Закрити</Button>
      </Buttons>
    </Screen>
  );
}
