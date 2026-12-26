import { useLayoutEffect, type ReactNode } from "react";
import styled from "styled-components";

import { desk, usePane } from "../../desktop/pane";
import { useConnectionProblem } from "../useConnectionProblem";
import { Hasyk, type HasykPose } from "./Hasyk";
import { PrimaryButton } from "./Sheet";

const Text = styled.p`
  margin: 0;
  max-width: 34ch;
  font-size: 16px;
  line-height: 1.5;
  color: var(--m-label-2);
  text-wrap: pretty;

  ${desk} {
    font-size: 15px;
  }
`;

const Box = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 0;
  text-align: center;

  p {
    text-wrap: balance;
  }
`;

const Title = styled.h2`
  margin: 4px 0 0;
  font-size: 22px;
  line-height: 1.25;
  font-weight: 700;
  letter-spacing: -0.015em;
  text-wrap: balance;

  ${desk} {
    font-size: 19px;
  }
`;

const Action = styled.div`
  width: 100%;
  max-width: 280px;
  margin-top: 14px;
`;

interface EmptyProps {
  /** Порожній увесь розділ: його пояснює Гасик. Без пози це рядок тексту всередині блоку. */
  pose?: HasykPose;
  title?: string;
  children?: ReactNode;
  /** Перша дія розділу. */
  action?: { label: string; onClick: () => void };
}

/**
 * «Тут поки порожньо». Якщо дані не завантажились через звʼязок, не вдаємо, що
 * їх немає: раніше під час збою сервера екрани пропонували «створити першу ціль».
 */
export function Empty({ pose, title, children, action }: EmptyProps) {
  const { failed } = useConnectionProblem();
  const { onEmpty } = usePane();
  const whole = !!pose;
  // До малювання: порожній розділ одразу стає на всю ширину.
  useLayoutEffect(() => {
    if (!whole || !onEmpty) return;
    onEmpty(true);
    return () => onEmpty(false);
  }, [whole, onEmpty]);
  if (!pose) return <Text>{failed ? "Не вдалося завантажити дані. Перевірте зʼєднання та повторіть." : children}</Text>;
  if (failed) return <Offline />;
  return (
    <Box>
      <Hasyk pose={pose} level />
      {title && <Title>{title}</Title>}
      {children && <Text>{children}</Text>}
      {action && (
        <Action>
          <PrimaryButton type="button" onClick={action.onClick}>
            {action.label}
          </PrimaryButton>
        </Action>
      )}
    </Box>
  );
}

/** За пошуком чи фільтром нічого немає. */
export function NothingFound({ title = "Нічого не знайдено", children }: { title?: string; children?: ReactNode }) {
  return (
    <Empty pose="poshuk" title={title}>
      {children ?? "Спробуйте інше слово або приберіть фільтр."}
    </Empty>
  );
}

/** Сервер не відповів: кнопка «Повторити» стоїть у смузі внизу екрана. */
export function Offline() {
  return (
    <Box>
      <Hasyk pose="nema-internetu" level />
      <Title>Немає звʼязку</Title>
      <Text>Не вдалося завантажити дані. Перевірте зʼєднання та повторіть.</Text>
    </Box>
  );
}
