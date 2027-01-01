import { useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { mapImportApi, type InvestImport, type InvestMappingInput, type OperationType } from "../../../services/apiInvest";
import { FilePreview } from "../../../mobile/ui/FilePreview";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { ActionButton, Actions } from "../../../mobile/ui/Page";
import { CurrencyPick, FormError, PickRow } from "./fields";
import { Lead } from "./parts";
import { showError, useKinds, useRefreshInvest } from "./useInvest";

// Незнайомий файл: людина один раз каже, що в якій колонці. Наступного разу такий
// самий файл прочитаємо без запитань.

const FIELDS: { key: string; label: string; need?: boolean }[] = [
  { key: "date", label: "Дата", need: true },
  { key: "type", label: "Що сталося" },
  { key: "name", label: "Назва активу" },
  { key: "symbol", label: "Тікер чи код" },
  { key: "isin", label: "ISIN" },
  { key: "quantity", label: "Кількість" },
  { key: "price", label: "Ціна" },
  { key: "amount", label: "Сума" },
  { key: "currency", label: "Валюта" },
  { key: "fee", label: "Комісія" },
  { key: "tax", label: "Податок" },
  { key: "external_id", label: "Номер операції" },
  { key: "note", label: "Коментар" },
];

const WORDS: { value: OperationType | "skip"; label: string }[] = [
  { value: "skip", label: "не брати" },
  { value: "buy", label: "купівля" },
  { value: "sell", label: "продаж" },
  { value: "coupon", label: "купон" },
  { value: "dividend", label: "дивіденди" },
  { value: "interest", label: "відсотки" },
  { value: "redemption", label: "погашення" },
  { value: "deposit", label: "поповнення" },
  { value: "withdraw", label: "виведення" },
  { value: "fee", label: "комісія" },
  { value: "tax", label: "податок" },
  { value: "staking", label: "винагорода монетами" },
  { value: "coins_in", label: "надійшли монети" },
  { value: "coins_out", label: "відправили монети" },
  { value: "opening", label: "було раніше" },
];

export function MappingForm({ data, onDone }: { data: InvestImport; onDone: () => void }) {
  const refresh = useRefreshInvest();
  const { data: kinds = [] } = useKinds();
  const mapping = data.mapping!;
  const sample = mapping.sample ?? [];
  const words = mapping.words ?? [];
  const [header, setHeader] = useState(mapping.header);
  const [columns, setColumns] = useState<Record<string, number>>(mapping.columns ?? {});
  const [types, setTypes] = useState<Record<string, string>>({});
  const [currency, setCurrency] = useState(mapping.currency || "UAH");
  const [single, setSingle] = useState(mapping.type);
  const [kind, setKind] = useState(mapping.kind_hint);
  const titles = sample[header] ?? mapping.titles ?? [];

  const save = useMutation({
    mutationFn: (input: InvestMappingInput) => mapImportApi(data.id, input),
    onSuccess: async () => {
      await refresh();
      onDone();
    },
    onError: showError("Не вдалося прочитати файл із такими колонками"),
  });

  const typeOf = (w: { word: string; type: string }) => types[w.word] ?? w.type;
  const has = (key: string) => columns[key] !== undefined && columns[key] >= 0;
  // Слова, яких ще не розуміємо, з'являються, щойно вибрано колонку «Що сталося».
  const unknown = has("type") ? words.filter((w) => !typeOf(w)) : [];
  const problem = !has("date")
    ? "Вкажіть колонку з датою"
    : !has("amount") && !has("quantity")
      ? "Вкажіть колонку із сумою або кількістю"
      : !has("type") && !single
        ? "Вкажіть колонку «Що сталося» або вид усіх операцій"
        : unknown.length
          ? "Поясніть слова з файлу"
          : "";
  const options = [{ value: "-1", label: "немає" }, ...titles.map((t, i) => ({ value: String(i), label: t || `Колонка ${i + 1}` }))];

  return (
    <>
      <Lead>Підкажіть, що в яких колонках. Запам'ятаємо, і наступний такий файл прочитаємо самі.</Lead>
      <FilePreview rows={sample} header={header} />
      <Section title="Колонки">
        <Group>
          <PickRow
            title="Назви колонок у рядку"
            value={String(header)}
            options={sample.map((_, i) => ({ value: String(i), label: String(i + 1) }))}
            onChange={(value) => {
              setHeader(Number(value));
              setColumns({});
            }}
          />
          {FIELDS.map((f) => (
            <PickRow
              key={f.key}
              title={f.label}
              value={String(columns[f.key] ?? -1)}
              options={options}
              onChange={(value) => {
                const next = { ...columns };
                if (value === "-1") delete next[f.key];
                else next[f.key] = Number(value);
                setColumns(next);
              }}
            />
          ))}
        </Group>
      </Section>
      {!has("type") && (
        <Section title="Усі рядки — це">
          <Group>
            <PickRow title="Вид операції" value={single} options={[{ value: "", label: "оберіть" }, ...WORDS.filter((w) => w.value !== "skip")]} onChange={setSingle} />
          </Group>
        </Section>
      )}
      {has("type") && words.length > 0 && (
        <Section title="Слова з файлу">
          <Group>
            {words.map((w) => (
              <PickRow key={w.word} title={w.word} value={typeOf(w)} options={[{ value: "", label: "оберіть" }, ...WORDS]} onChange={(value) => setTypes({ ...types, [w.word]: value })} />
            ))}
          </Group>
          <Footnote>Рядки зі словом «не брати» пропустимо.</Footnote>
        </Section>
      )}
      <Section title="Якщо у файлі не вказано">
        <Group>
          {!has("currency") && <Row title="Валюта" trailing={<CurrencyPick label="Валюта файлу" value={currency} onChange={setCurrency} />} />}
          <PickRow title="Вид активу" value={kind} options={kinds.map((k) => ({ value: k.code, label: k.name }))} onChange={setKind} />
        </Group>
      </Section>
      {problem && <FormError role="status">{problem}</FormError>}
      <Actions>
        <ActionButton $primary disabled={!!problem || save.isPending} onClick={() => save.mutate({ header, columns, types: Object.fromEntries(words.map((w) => [w.word, typeOf(w)])), currency, type: has("type") ? "" : single, kind_hint: kind })}>
          {save.isPending ? "Читаємо…" : "Прочитати файл"}
        </ActionButton>
        {data.status === "pending" && <ActionButton onClick={onDone}>Скасувати</ActionButton>}
      </Actions>
    </>
  );
}
