import type { ReactNode } from "react";
import styled from "styled-components";

import { useIsMobile } from "../../hooks/useIsMobile";
import { useConnectionProblem } from "../useConnectionProblem";
import { PrimaryButton } from "./Sheet";

const Text = styled.p`
  margin: 0;
  max-width: 34ch;
  font-size: 16px;
  line-height: 1.5;
  color: var(--m-label-2);
  text-wrap: pretty;
`;

const Action = styled.div`
  width: 240px;
  margin-top: 4px;
`;

interface EmptyProps {
  children: ReactNode;
  /** Перша дія розділу. На ПК — кнопка поруч, на телефоні — нагадування про «+» угорі. */
  action?: { label: string; onClick: () => void };
}

/**
 * «Тут поки порожньо». Якщо дані не завантажились через звʼязок, не вдаємо, що
 * їх немає: раніше під час збою сервера екрани пропонували «створити першу ціль».
 */
export function Empty({ children, action }: EmptyProps) {
  const { failed } = useConnectionProblem();
  const isMobile = useIsMobile();
  if (failed) return <Text>Не вдалося завантажити дані. Перевірте зʼєднання та повторіть.</Text>;
  return (
    <>
      <Text>
        {children}
        {action && isMobile && " Натисніть «+»."}
      </Text>
      {action && !isMobile && (
        <Action>
          <PrimaryButton type="button" onClick={action.onClick}>
            {action.label}
          </PrimaryButton>
        </Action>
      )}
    </>
  );
}
