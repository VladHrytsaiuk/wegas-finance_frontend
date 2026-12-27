import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { tryPhoneApi } from "../../../services/apiPhone";
import { formatMoney } from "../../../utils/helpers";
import { errorText } from "./family";

// Чи прочитаємо сповіщення банку: людина вставляє текст, ми показуємо, що вийде.

const Area = styled.textarea`
  width: 100%;
  min-height: 120px;
  padding: 12px 14px;
  box-sizing: border-box;
  border: none;
  border-radius: 12px;
  outline: none;
  resize: vertical;
  background: var(--m-field);
  font: inherit;
  font-size: 16px;
  line-height: 1.45;
  color: var(--m-label);

  &:focus-visible {
    box-shadow: inset 0 0 0 2px var(--m-accent);
  }

  ${desk} {
    font-size: 15px;
  }
`;

export function PhoneTrySheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [text, setText] = useState("");
  const check = useMutation({ mutationFn: tryPhoneApi, onError: (error) => toast.error(errorText(error, "Не вдалося перевірити")) });
  const op = check.data?.operation;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Перевірити сповіщення"
      cancelLabel="Закрити"
      footer={
        <PrimaryButton type="button" disabled={!text.trim() || check.isPending} onClick={() => check.mutate(text)}>
          {check.isPending ? "Перевіряємо…" : "Перевірити"}
        </PrimaryButton>
      }
    >
      <div>
        <Area
          aria-label="Текст сповіщення"
          name="notification"
          autoComplete="off"
          placeholder="Наприклад: Оплата 120,50 UAH, Кавʼярня, картка *1234…"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            check.reset();
          }}
        />
        <Footnote>Вставте текст сповіщення чи SMS від банку. Він ніде не зберігається.</Footnote>
      </div>
      <div aria-live="polite">
        {op ? (
          <Group>
            <Row title={op.type === "income" ? "Надходження" : "Витрата"} trailing={<Meta>{formatMoney(op.amount, op.currency || "UAH")}</Meta>} />
            <Row title={op.type === "income" ? "Від кого" : "Продавець"} trailing={<Meta>{op.merchant || "Не вказано"}</Meta>} />
          </Group>
        ) : (
          check.data && <Footnote style={{ margin: 0 }}>{check.data.answer.message}.</Footnote>
        )}
      </div>
    </Sheet>
  );
}
