import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { enUS, uk } from "date-fns/locale";
import { HiCheckCircle } from "react-icons/hi2";
import toast from "react-hot-toast";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { plural } from "../../../mobile/plural";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { linkInboxMatchesApi, type InboxEntry, type InboxMatch } from "../../../services/apiInbox";
import { formatMoney } from "../../../utils/helpers";
import { afterReceipt } from "./afterReceipt";
import { receiptTitle } from "./inboxLabels";

// Чеки, для яких операція знайшлась однозначно: людина переглядає пари й
// звʼязує всі одним дотиком, зайве знімає.

const Mark = styled.span<{ $on: boolean }>`
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  color: var(--m-accent);

  &::before {
    content: "";
    display: ${(p) => (p.$on ? "none" : "block")};
    width: 20px;
    height: 20px;
    box-sizing: border-box;
    border: 1.5px solid var(--m-label-2);
    border-radius: 50%;
  }
`;

const Pair = styled.span`
  display: block;
`;

interface Props {
  matches: InboxMatch[];
  entries: InboxEntry[];
  onClose: () => void;
}

export function MatchesSheet({ matches, entries, onClose }: Props) {
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const locale = language === "uk" ? uk : enUS;
  const day = (at: number) => format(new Date(at), "d MMM, HH:mm", { locale });
  const [skipped, setSkipped] = useState<string[]>([]);
  const chosen = matches.filter((m) => !skipped.includes(m.inbox_id));

  const link = useMutation({
    mutationFn: () => linkInboxMatchesApi(chosen.map(({ inbox_id, transaction_id }) => ({ inbox_id, transaction_id }))),
    onSuccess: (linked) => {
      if (linked > 0) toast.success(`Звʼязано ${linked} ${plural(linked, "чек", "чеки", "чеків")}`);
      if (linked < chosen.length) toast("Частина операцій змінилась: ці чеки перевірте самі");
      onClose();
    },
    onError: () => toast.error("Не вдалося звʼязати чеки"),
    onSettled: () => {
      void afterReceipt(queryClient, chosen.map((m) => m.transaction_id));
      for (const key of ["inbox", "transactions", "transactions-infinite", "transaction", "stats"]) queryClient.invalidateQueries({ queryKey: [key] });
    },
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Чеки й операції"
      footer={
        <PrimaryButton type="button" disabled={chosen.length === 0 || link.isPending} onClick={() => link.mutate()}>
          {link.isPending ? "Звʼязуємо…" : chosen.length === 0 ? "Нічого не обрано" : `Звʼязати ${chosen.length}`}
        </PrimaryButton>
      }
    >
      <Footnote style={{ margin: 0 }}>Сума й час збігаються. Товари з чека перейдуть в операцію, а введені вами залишаться. Зайве зніміть дотиком.</Footnote>
      <Group>
        {matches.map((m) => {
          const entry = entries.find((e) => e.id === m.inbox_id);
          const on = !skipped.includes(m.inbox_id);
          const tx = m.transaction;
          return (
            <Row
              key={m.inbox_id}
              checked={on}
              onClick={() => setSkipped((ids) => (on ? [...ids, m.inbox_id] : ids.filter((id) => id !== m.inbox_id)))}
              leading={<Mark $on={on}>{on && <HiCheckCircle size={24} aria-hidden="true" />}</Mark>}
              title={entry ? receiptTitle(entry) : "Чек"}
              subtitle={
                <>
                  {entry?.occurred_at && <Pair>Чек: {day(entry.occurred_at)}</Pair>}
                  <Pair>Операція: {[day(tx.date), tx.counterparty_name || tx.note, m.account_name].filter(Boolean).join(", ")}</Pair>
                </>
              }
              wrapSubtitle
              trailing={<Meta>{formatMoney(tx.amount, tx.currency, language)}</Meta>}
            />
          );
        })}
      </Group>
    </Sheet>
  );
}
