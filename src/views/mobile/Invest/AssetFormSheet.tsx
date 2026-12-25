import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { updateInstrumentApi, type InvestInstrument, type InvestInstrumentInput, type InvestKind } from "../../../services/apiInvest";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { toInput, toNum } from "./decimal";
import { CurrencyPick, DateRow, FieldRow, NumberRow, PickRow } from "./fields";
import { showError, useRefreshInvest } from "./useInvest";

// Виправити дані активу. Показуємо лише поля, які для цього виду мають сенс.

const TAXES = [
  { value: "", label: "за видом активу" },
  { value: "none", label: "не оподатковується" },
  { value: "securities", label: "як цінні папери" },
  { value: "crypto", label: "як криптовалюта" },
];

const SOURCES = [
  { value: "", label: "автоматично" },
  { value: "manual", label: "вручну" },
];

export function AssetFormSheet({ instrument, kind, onClose }: { instrument: InvestInstrument; kind: InvestKind; onClose: () => void }) {
  const refresh = useRefreshInvest();
  const [form, setForm] = useState(() => ({ ...instrument, nominal: toInput(instrument.nominal), rate: toInput(instrument.rate) }));
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });
  const save = useMutation({
    mutationFn: () => {
      const data: InvestInstrumentInput = { ...form, nominal: toNum(form.nominal) || "0", rate: toNum(form.rate) || "0", schedule: instrument.schedule };
      return updateInstrumentApi(instrument.id, data);
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Збережено");
      onClose();
    },
    onError: showError("Не вдалося зберегти зміни"),
  });

  const bond = kind.valuation === "bond";
  const deposit = kind.valuation === "deposit";
  const listed = kind.valuation === "market";
  const coin = kind.class === "crypto";
  // ОВДП заповнює НБУ: ставку й дати руками не змінюють, лише назву.
  const official = kind.code === "ovdp";
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Змінити актив"
      footer={
        <PrimaryButton type="button" disabled={(!form.name.trim() && !form.symbol.trim()) || save.isPending} onClick={() => save.mutate()}>
          Зберегти
        </PrimaryButton>
      }
    >
      <Section>
        <Group>
          <FieldRow title="Назва" value={form.name} onChange={(name) => set({ name })} />
          {(listed || coin) && <FieldRow title={coin ? "Код монети" : "Тікер"} autoCapitalize="characters" spellCheck={false} value={form.symbol} onChange={(symbol) => set({ symbol: symbol.toUpperCase() })} />}
          {listed && !coin && <FieldRow title="Біржа" placeholder="Напр. NYSE" value={form.exchange} onChange={(exchange) => set({ exchange })} />}
          {!official && !coin && <FieldRow title="Країна" placeholder="Дві літери: US, IE, UA" maxLength={2} autoCapitalize="characters" value={form.country} onChange={(country) => set({ country: country.toUpperCase() })} />}
          {(listed || (bond && !official)) && !coin && <FieldRow title="ISIN" placeholder="Не обов'язково" autoCapitalize="characters" spellCheck={false} value={form.isin} onChange={(isin) => set({ isin: isin.toUpperCase().replace(/\s/g, "") })} />}
          {bond && !official && <NumberRow title="Номінал" unit={form.currency} value={form.nominal} onChange={(nominal) => set({ nominal })} />}
          {((bond && !official) || deposit) && <NumberRow title={deposit ? "Ставка" : "Купон"} unit="% на рік" value={form.rate} onChange={(rate) => set({ rate })} />}
          {((bond && !official) || deposit) && <DateRow title={deposit ? "Закінчується" : "Погашення"} years={1} value={form.maturity_date} onChange={(maturity_date) => set({ maturity_date })} />}
          {deposit && (
            <PickRow
              title="Відсотки"
              value={form.payout || "monthly"}
              onChange={(payout) => set({ payout })}
              options={[
                { value: "monthly", label: "щомісяця" },
                { value: "end", label: "у кінці строку" },
                { value: "capitalize", label: "додаються до суми" },
              ]}
            />
          )}
          {!official && kind.valuation !== "currency" && <Row title="Валюта" trailing={<CurrencyPick label="Валюта активу" value={form.currency} onChange={(currency) => set({ currency })} />} />}
        </Group>
      </Section>
      {!official && (
        <Section>
          <Group>
            {listed && (
              <PickRow title="Ціна" value={form.price_source === "manual" ? "manual" : ""} onChange={(price_source) => set({ price_source: price_source || (coin ? "coingecko" : "") })} options={SOURCES} />
            )}
            <PickRow title="Податок" value={form.tax_group} onChange={(tax_group) => set({ tax_group })} options={TAXES} />
          </Group>
          <Footnote>Країна впливає на розподіл портфеля, група податку — на декларацію.</Footnote>
        </Section>
      )}
      <Group>
        <Row title={<RowInput $align="left" aria-label="Нотатка" placeholder="Нотатка" value={form.note} onChange={(e) => set({ note: e.target.value })} />} />
      </Group>
    </Sheet>
  );
}
