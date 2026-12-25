import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { format } from "date-fns";
import toast from "react-hot-toast";
import styled from "styled-components";

import { useUserRole } from "../../../hooks/useUserRole";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { RowInput, Switch } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { deleteIcon } from "../../../mobile/ui/menuIcons";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import {
  createReminderApi,
  deleteReminderApi,
  updateReminderApi,
  type ReminderItem,
  type ReminderRepeat,
} from "../../../services/apiReminders";
import { getUsersApi } from "../../../services/apiUsers";
import { LEADS, leadLabel, REPEATS, repeatLabel } from "./reminders";

// Власне нагадування: що, коли, чи повторюється і за скільки сказати.

const ErrorText = styled.p`
  margin: 0;
  font-size: 14px;
  color: var(--m-danger);
`;

export function ReminderSheet({ item, onClose }: { item?: ReminderItem; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { role } = useUserRole();
  const { data: members = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const [title, setTitle] = useState(item?.title ?? "");
  const [note, setNote] = useState(item?.note ?? "");
  const [date, setDate] = useState(item?.date ?? format(new Date(), "yyyy-MM-dd"));
  const [repeat, setRepeat] = useState<ReminderRepeat>(item?.repeat === "week" ? "" : (item?.repeat ?? ""));
  const [lead, setLead] = useState(item?.lead_days ?? 1);
  const [family, setFamily] = useState(!!item?.family);
  const [picker, setPicker] = useState<"repeat" | "lead" | "delete" | null>(null);
  const [tried, setTried] = useState(false);

  const problem = !title.trim() ? "Напишіть, про що нагадати" : !date ? "Вкажіть дату" : "";
  const finish = async (text: string) => {
    await queryClient.invalidateQueries({ queryKey: ["reminders"] });
    toast.success(text);
    onClose();
  };
  const fail = (error: unknown) => {
    const text = (isAxiosError(error) && error.response?.data?.error) || "";
    toast.error(/[а-яіїєґ]/i.test(text) ? text : "Не вдалося зберегти нагадування");
  };

  const save = useMutation({
    mutationFn: () => {
      const input = { title: title.trim(), note: note.trim(), date, repeat, lead_days: lead, family };
      return item?.id ? updateReminderApi(item.id, input) : createReminderApi(input);
    },
    onSuccess: () => finish(item ? "Нагадування змінено" : "Нагадаємо вчасно"),
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: () => deleteReminderApi(item?.id ?? ""),
    onSuccess: () => finish("Нагадування видалено"),
    onError: () => toast.error("Не вдалося видалити нагадування"),
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={item ? "Змінити" : "Нове нагадування"}
      trailing={
        item && (
          <SheetTextButton type="button" aria-label="Видалити нагадування" onClick={() => setPicker("delete")}>
            {deleteIcon}
          </SheetTextButton>
        )
      }
      footer={
        <PrimaryButton
          type="button"
          disabled={save.isPending || remove.isPending}
          onClick={() => {
            setTried(true);
            if (!problem) save.mutate();
            else if (!title.trim()) document.getElementById("reminder-title")?.focus();
          }}
        >
          {save.isPending ? "Збереження…" : "Зберегти"}
        </PrimaryButton>
      }
    >
      <Group>
        <Row
          title={
            <RowInput
              id="reminder-title"
              $align="left"
              type="text"
              aria-label="Про що нагадати"
              placeholder="Наприклад, податок за квартал"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          }
        />
        <Row
          title={
            <RowInput $align="left" type="text" aria-label="Нотатка" placeholder="Нотатка" value={note} onChange={(e) => setNote(e.target.value)} />
          }
        />
      </Group>
      <Group>
        <Row title="Коли" trailing={<RowInput type="date" aria-label="Коли" value={date} onChange={(e) => setDate(e.target.value)} />} />
        <Row onClick={() => setPicker("lead")} title="Нагадати" trailing={<Meta>{leadLabel(lead)}</Meta>} chevron />
        <Row onClick={() => setPicker("repeat")} title="Повторювати" trailing={<Meta>{repeatLabel(repeat)}</Meta>} chevron />
        {role !== "child" && members.length > 1 && (
          <Row
            title="Для всієї сімʼї"
            subtitle="Побачать усі дорослі"
            trailing={<Switch label="Для всієї сімʼї" checked={family} onChange={setFamily} />}
          />
        )}
      </Group>
      {tried && problem && <ErrorText role="alert">{problem}</ErrorText>}

      <ConfirmSheet
        open={picker === "lead"}
        onOpenChange={(open) => !open && setPicker(null)}
        message="Коли нагадати"
        actions={LEADS.map((l) => ({ label: l.value === lead ? `✓ ${l.label}` : l.label, onSelect: () => setLead(l.value) }))}
      />
      <ConfirmSheet
        open={picker === "repeat"}
        onOpenChange={(open) => !open && setPicker(null)}
        message="Як часто повторювати"
        actions={REPEATS.map((r) => ({ label: r.value === repeat ? `✓ ${r.label}` : r.label, onSelect: () => setRepeat(r.value) }))}
      />
      <ConfirmSheet
        open={picker === "delete"}
        onOpenChange={(open) => !open && setPicker(null)}
        message={`Видалити «${item?.title}»?`}
        actions={[{ label: "Видалити нагадування", destructive: true, onSelect: () => remove.mutate() }]}
      />
    </Sheet>
  );
}
