import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { setPriceApi, type InvestInstrument } from "../../../services/apiInvest";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { isPositive, toNum } from "./decimal";
import { CurrencyPick, DateRow, NumberRow } from "./fields";
import { today } from "./format";
import { showError, useRefreshInvest } from "./useInvest";

// Власна ціна активу: для квартири чи фонду, яких немає на біржі, або щоб
// виправити те, що прийшло ззовні.

export function PriceSheet({ instrument, unit, onClose }: { instrument: InvestInstrument; unit: string; onClose: () => void }) {
  const refresh = useRefreshInvest();
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState(instrument.currency);
  const [date, setDate] = useState(today());
  const save = useMutation({
    mutationFn: () => setPriceApi(instrument.id, { date, price: toNum(price), currency }),
    onSuccess: async () => {
      await refresh();
      toast.success("Ціну збережено");
      onClose();
    },
    onError: showError("Не вдалося зберегти ціну"),
  });
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Ціна зараз"
      footer={
        <PrimaryButton type="button" disabled={!isPositive(toNum(price)) || !date || date > today() || save.isPending} onClick={() => save.mutate()}>
          Зберегти
        </PrimaryButton>
      }
    >
      <Section>
        <Group>
          <NumberRow title={unit ? `Ціна за 1 ${unit}` : "Ціна"} value={price} onChange={setPrice} after={<CurrencyPick label="Валюта ціни" value={currency} onChange={setCurrency} />} />
          <DateRow title="Станом на" max={today()} value={date} onChange={setDate} />
        </Group>
        <Footnote>Ця ціна важливіша за біржову до дня, коли прийде новіша.</Footnote>
      </Section>
    </Sheet>
  );
}
