import { useState } from "react";
import { format, isToday } from "date-fns";
import styled from "styled-components";

import { desk } from "../../desktop/pane";

import { flushOutbox } from "../../offline/outbox";
import { useConnectionProblem } from "../useConnectionProblem";

const Bar = styled.div`
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(var(--m-tabbar-h) + env(safe-area-inset-bottom) + 8px);
  z-index: 890;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 6px 4px 16px;
  border-radius: var(--m-radius-group);
  background: var(--m-label);
  color: var(--m-bg);
  font-family: var(--m-font);
  font-size: 15px;

  small {
    font-size: 14px;
    opacity: 0.8;
    white-space: nowrap;
  }

  ${desk} {
    left: auto;
    right: 24px;
    bottom: 24px;
  }
`;

const Retry = styled.button`
  flex-shrink: 0;
  min-height: 44px;
  padding: 0 12px;
  border: none;
  background: none;
  font: inherit;
  font-weight: 600;
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;

  &:disabled {
    opacity: 0.6;
  }
`;

/** Одне повідомлення про збій звʼязку для всіх екранів. */
export function ConnectionNotice() {
  const { failed, savedAt, retry } = useConnectionProblem();
  const [busy, setBusy] = useState(false);
  if (!failed) return null;
  return (
    <Bar role="status" data-m-tabbar="">
      <span>
        Немає звʼязку{savedAt > 0 && <small> · дані за {format(savedAt, isToday(savedAt) ? "HH:mm" : "dd.MM, HH:mm")}</small>}
      </span>
      <Retry
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          await Promise.all([retry().catch(() => undefined), flushOutbox()]);
          setBusy(false);
        }}
      >
        {busy ? "Пробуємо…" : "Повторити"}
      </Retry>
    </Bar>
  );
}
