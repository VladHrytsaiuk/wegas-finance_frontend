import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { useSettings } from "../../../context/SettingsContext";
import { parseMinor } from "../../../mobile/decimal";
import { numberField } from "../../../mobile/numberField";
import { plural } from "../../../mobile/plural";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { earlyLoanApi, type EarlyEffect, type Loan } from "../../../services/apiLoans";
import { formatMoney } from "../../../utils/helpers";
import { dayText, loanError, today, useLoanRefresh } from "./loans";

// Дострокове погашення: спершу видно, що воно дасть, тоді записуємо.

const EFFECTS: { value: EarlyEffect; label: string }[] = [
  { value: "term", label: "Скоротити строк" },
  { value: "payment", label: "Менший платіж" },
];

export function EarlySheet({ loan, synced, onClose }: { loan: Loan; synced: boolean; onClose: () => void }) {
  const { language } = useSettings();
  const refresh = useLoanRefresh();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today());
  const [effect, setEffect] = useState<EarlyEffect>("term");
  const [record, setRecord] = useState(!synced);
  const money = (minor: number) => formatMoney(minor, loan.currency, language);

  const input = { amount: parseMinor(amount), date, effect, record };
  const key = `${input.amount}:${date}:${effect}`;
  const [asked, setAsked] = useState(key);
  useEffect(() => {
    const timer = setTimeout(() => setAsked(key), 350);
    return () => clearTimeout(timer);
  }, [key]);
  const tooMuch = input.amount > loan.left;
  const ready = input.amount > 0 && !tooMuch && !!date && date <= today();
  const { data: after } = useQuery({
    queryKey: ["loans", loan.id, "early", asked],
    queryFn: () => earlyLoanApi(loan.id, input, true),
    enabled: ready && asked === key,
    placeholderData: (before) => before,
    retry: false,
  });
  const save = useMutation({
    mutationFn: () => earlyLoanApi(loan.id, input),
    onSuccess: async (saved) => {
      await refresh();
      toast.success(saved.closed ? "Кредит закрито" : "Погашення враховано");
      onClose();
    },
    onError: (error) => toast.error(loanError(error, "Не вдалося записати погашення")),
  });
  const sooner = after ? loan.total - after.total : 0;

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Дострокове погашення"
      footer={
        <PrimaryButton type="button" disabled={!ready || save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? "Збереження…" : tooMuch ? `Не більше ${money(loan.left)}` : input.amount > 0 && input.amount === loan.left ? "Закрити кредит" : "Записати погашення"}
        </PrimaryButton>
      }
    >
      <Section>
        <Group>
          <Row
            title={`Сума, ${loan.currency}`}
            trailing={<RowInput type="text" autoComplete="off" inputMode="decimal" aria-label="Сума погашення" placeholder="0" {...numberField(amount, setAmount)} />}
          />
          <Row title="Дата" trailing={<RowInput type="date" aria-label="Дата погашення" max={today()} value={date} onChange={(e) => setDate(e.target.value)} />} />
          <Row title="Записати витрату" subtitle="З рахунку кредиту" trailing={<Switch label="Записати витрату" checked={record} onChange={setRecord} />} />
        </Group>
        <Footnote>
          {synced ? "Операції рахунку завантажує банк, тож витрату вмикайте, лише якщо платили не з нього. " : ""}Сума понад черговий платіж. Залишок боргу: {money(loan.left)}.
        </Footnote>
      </Section>
      {input.amount !== loan.left && <Segmented label="Що змінити" value={effect} onChange={setEffect} options={EFFECTS} />}
      {ready && after && (
        <Section caption="Що це дасть">
          <Group>
            <Row title="Менше переплати" trailing={<Amount $tone="income">{money(Math.max(loan.cost - after.cost, 0))}</Amount>} />
            {after.closed ? (
              <Row title="Кредит закриється" trailing={<Amount $tone="muted">{dayText(date)}</Amount>} />
            ) : (
              <>
                <Row
                  title="Останній платіж"
                  subtitle={sooner > 0 ? `На ${sooner} ${plural(sooner, "платіж", "платежі", "платежів")} раніше` : undefined}
                  trailing={<Amount $tone="muted">{dayText(after.end_date)}</Amount>}
                />
                <Row title="Черговий платіж" trailing={<Amount>{money(after.next_payment)}</Amount>} />
              </>
            )}
          </Group>
        </Section>
      )}
    </Sheet>
  );
}
