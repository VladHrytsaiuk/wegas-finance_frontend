import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiCheck } from "react-icons/hi2";

import { Footnote } from "../../../mobile/ui/Field";
import { Group, Row } from "../../../mobile/ui/Group";
import { Sheet } from "../../../mobile/ui/Sheet";
import { saveBudgetDayApi } from "../../../services/apiBudgets";

// Після 28-го числа не дає сервер: у лютому такого дня може не бути.
const DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

interface BudgetDaySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: number;
}

/** З якого числа рахувати місячні ліміти, наприклад від дня зарплати. */
export function BudgetDaySheet({ open, onOpenChange, value }: BudgetDaySheetProps) {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: saveBudgetDayApi,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["stats"] });
      toast.success("Початок місяця змінено");
      onOpenChange(false);
    },
    onError: () => toast.error("Не вдалося змінити початок місяця"),
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Місяць починається">
      <Footnote>Наприклад, у день зарплати. Діє для місячних лімітів усієї родини, статистика лишається за календарем.</Footnote>
      <Group>
        {DAYS.map((day) => (
          <Row
            key={day}
            disabled={save.isPending}
            onClick={() => (day === value ? onOpenChange(false) : save.mutate(day))}
            title={`${day}-го числа`}
            trailing={day === value ? <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" /> : undefined}
          />
        ))}
      </Group>
    </Sheet>
  );
}
