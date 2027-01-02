import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import styled from "styled-components";

import { useHasTrash } from "../../../hooks/useHasTrash";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { deleteIcon } from "../../../mobile/ui/menuIcons";
import { Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { deleteReminderApi, type ReminderItem } from "../../../services/apiReminders";
import { LETTER_SEALED, letterCame } from "./letter";

// Лист собі: до свого дня запечатаний, того дня відкривається.

const Top = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding-bottom: 12px;
  text-align: center;

  h2 {
    margin: 8px 0 0;
    font-size: 24px;
    line-height: 1.2;
    font-weight: 750;
    letter-spacing: -0.02em;
    text-wrap: balance;
  }

  p {
    margin: 0;
    max-width: 22em;
    font-size: 16px;
    line-height: 1.4;
    color: var(--m-label-2);
    text-wrap: balance;
  }
`;

const Words = styled.p`
  margin: 0;
  padding: 20px;
  border-radius: var(--m-radius-card);
  background: var(--m-card);
  font-size: 18px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

export function LetterSheet({ item, onClose }: { item: ReminderItem; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState(false);
  const hasTrash = useHasTrash();
  const came = letterCame(item);

  const remove = useMutation({
    mutationFn: () => deleteReminderApi(item.id ?? ""),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["reminders"] });
      toast.success("Лист видалено");
      onClose();
    },
    onError: () => toast.error("Не вдалося видалити лист"),
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Лист собі"
      cancelLabel="Закрити"
      trailing={
        <SheetTextButton type="button" aria-label="Видалити лист" disabled={remove.isPending} onClick={() => setAsking(true)}>
          {deleteIcon}
        </SheetTextButton>
      }
    >
      <Top>
        <Hasyk pose="sviata" width={came ? 140 : 200} />
        <h2>{came ? "Твій лист повернувся" : LETTER_SEALED}</h2>
        <p>{came ? "Ось твої слова з минулого Нового року" : "Гасик береже його й того дня поверне тобі. Прочитати раніше не вийде."}</p>
      </Top>
      {came && <Words>{item.note}</Words>}

      <ConfirmSheet
        open={asking}
        onOpenChange={(open) => !open && setAsking(false)}
        message={hasTrash ? "Видалити лист? 30 днів його можна буде повернути з кошика в налаштуваннях." : "Видалити лист назавжди?"}
        actions={[{ label: "Видалити лист", destructive: true, onSelect: () => remove.mutate() }]}
      />
    </Sheet>
  );
}
