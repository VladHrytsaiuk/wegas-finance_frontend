import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays, addMonths, format } from "date-fns";
import toast from "react-hot-toast";

import { useBookAction } from "../../../hooks/useBooks";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { lendBookApi, type Book } from "../../../services/apiBooks";
import { createCounterpartyApi, getCounterpartiesApi } from "../../../services/apiCounterparties";
import { CounterpartyPicker } from "../AddSheet/CounterpartyPicker";

const NO_USAGE = new Map<string, number>();
const DAY = "yyyy-MM-dd";

/** Кому дали книжку й до якого дня. */
export function LendSheet({ book, onClose }: { book: Book; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: people = [] } = useQuery({ queryKey: ["counterparties"], queryFn: getCounterpartiesApi });
  const [person, setPerson] = useState("");
  const [due, setDue] = useState(format(addMonths(new Date(), 1), DAY));
  const [picking, setPicking] = useState(false);
  const lend = useBookAction("Записано", onClose);
  const create = useMutation({
    mutationFn: createCounterpartyApi,
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["counterparties"] });
      setPerson(created.id);
      setPicking(false);
    },
    onError: () => toast.error("Не вдалося додати людину"),
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Дати почитати"
      footer={
        <PrimaryButton type="button" disabled={!person || lend.isPending} onClick={() => lend.mutate(() => lendBookApi(book.id, { counterparty_id: person, due_at: due }))}>
          {lend.isPending ? "Збереження…" : "Записати"}
        </PrimaryButton>
      }
    >
      <div>
        <Group>
          <Row onClick={() => setPicking(true)} title="Кому" trailing={<Meta>{people.find((p) => p.id === person)?.name ?? "Вибрати"}</Meta>} chevron />
          <Row
            title="Повернути до"
            trailing={
              due ? (
                <RowInput type="date" name="book-due" aria-label="Повернути до" min={format(addDays(new Date(), 1), DAY)} value={due} onChange={(e) => setDue(e.target.value)} />
              ) : (
                <SheetTextButton type="button" aria-label="Вказати, коли повернути" onClick={() => setDue(format(addMonths(new Date(), 1), DAY))}>
                  Вказати
                </SheetTextButton>
              )
            }
          />
          {due && <Row onClick={() => setDue("")} title={<span style={{ color: "var(--m-accent)" }}>Без строку</span>} />}
        </Group>
        <Footnote>{due ? "Нагадаємо за день до цього." : "Книжка буде у списку «Не вдома», але нагадування не прийде."}</Footnote>
      </div>
      <CounterpartyPicker
        open={picking}
        onOpenChange={setPicking}
        title="Кому"
        counterparties={people}
        usage={NO_USAGE}
        typeOrder={["person", "other", "shop"]}
        value={person}
        onSelect={setPerson}
        onCreate={(data) => create.mutate(data)}
        isCreating={create.isPending}
      />
    </Sheet>
  );
}
