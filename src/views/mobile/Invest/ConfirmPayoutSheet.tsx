import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { confirmPayoutApi, type InvestPayout } from "../../../services/apiInvest";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { NamedAccountValue } from "../../../mobile/ui/PickedValue";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { CardPicker, useCardCandidates } from "./CardPicker";
import { isPositive, subtract, toInput, toNum } from "./decimal";
import { DateRow, NumberRow } from "./fields";
import { PAYOUT_NAME, today } from "./format";
import { candidateChoice, type FinanceChoice } from "./operationForm";
import { showError, usePortfolio, useRefreshInvest } from "./useInvest";

// «Гроші прийшли?» — підтвердити виплату з графіка. Сума й дата вже стоять,
// тож зазвичай досить натиснути одну кнопку.

export function ConfirmPayoutSheet({ payout, onClose }: { payout: InvestPayout; onClose: () => void }) {
  const refresh = useRefreshInvest();
  const { data: portfolio } = usePortfolio();
  const account = portfolio?.accounts.find((a) => a.id === payout.account_id);
  const [date, setDate] = useState(payout.date > today() ? today() : payout.date);
  const [amount, setAmount] = useState(toInput(subtract(payout.amount, payout.tax)));
  const [card, setCard] = useState<FinanceChoice | null | undefined>(undefined);
  const [picking, setPicking] = useState(false);

  const toCard = !!account && !account.track_cash;
  const earning = payout.kind !== "redemption";
  const move = { direction: "in" as const, date, currency: payout.currency, amount: toNum(amount), earning };
  const { data: candidates = [] } = useCardCandidates(move, toCard);
  const exact = candidates.filter((c) => c.exact);
  const finance = card !== undefined ? card : exact.length === 1 ? candidateChoice(exact[0]) : null;
  const other = finance?.account_id && finance.currency !== payout.currency;

  const confirm = useMutation({
    mutationFn: () =>
      confirmPayoutApi(payout.id, {
        date,
        amount: toNum(amount),
        finance: toCard && finance ? { tx_id: finance.tx_id, account_id: finance.account_id, amount: finance.amount } : undefined,
      }),
    onSuccess: async () => {
      await refresh(toCard);
      toast.success("Виплату записано");
      onClose();
    },
    onError: showError("Не вдалося записати виплату"),
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={`${PAYOUT_NAME[payout.kind]} прийшов?`.replace("Погашення прийшов", "Погашення прийшло").replace(/(Дивіденди|Відсотки) прийшов/, "$1 прийшли")}
      footer={
        <PrimaryButton type="button" disabled={!isPositive(toNum(amount)) || !date || date > today() || (!!other && !isPositive(finance?.amount ?? "")) || confirm.isPending} onClick={() => confirm.mutate()}>
          Так, отримано
        </PrimaryButton>
      }
    >
      <Section>
        <Group>
          <Row title={payout.name} subtitle={payout.account_name} />
          <NumberRow title="Отримали" unit={payout.currency} value={amount} onChange={setAmount} />
          <DateRow title="Дата" max={today()} value={date} onChange={setDate} />
          {toCard && <Row onClick={() => setPicking(true)} title="Куди прийшли" trailing={<NamedAccountValue id={finance?.account_id} name={finance?.label} empty="Не вказано" />} chevron />}
          {other && <NumberRow title="Зарахувалося" unit={finance.currency} value={toInput(finance.amount)} onChange={(value) => setCard({ ...finance, amount: toNum(value) })} />}
        </Group>
        {toCard && (
          <Footnote>
            {earning
              ? finance
                ? "У бюджеті це дохід."
                : "Вкажіть рахунок, щоб виплата була серед доходів у бюджеті."
              : finance
                ? "У бюджеті це буде переказ, а не дохід."
                : "Вкажіть картку, щоб у бюджеті ці гроші не порахувалися доходом."}
          </Footnote>
        )}
      </Section>
      {toCard && <CardPicker open={picking} onOpenChange={setPicking} move={move} value={finance} onPick={setCard} />}
    </Sheet>
  );
}
