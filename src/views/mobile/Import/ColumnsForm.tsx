import { useState, type ReactNode } from "react";

import type { StatementMapping, StatementTable } from "../../../services/apiImport";
import { FilePreview } from "../../../mobile/ui/FilePreview";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Section } from "../../../mobile/ui/Group";
import { PrimaryButton } from "../../../mobile/ui/Sheet";
import { PickRow } from "../Invest/fields";

// Виписка незнайомого банку: людина раз каже, що в якій колонці, далі такий файл
// читаємо без запитань. Здогади вже підставлено, лишається перевірити.

const MAIN = [
  { key: "date", label: "Дата" },
  { key: "description", label: "Опис" },
  { key: "name", label: "Отримувач або магазин" },
];
const EXTRA = [
  { key: "time", label: "Час" },
  { key: "currency", label: "Валюта суми" },
  { key: "mcc", label: "MCC" },
  { key: "status", label: "Статус" },
];
const WAYS = [
  { value: "income", label: "надходження" },
  { value: "expense", label: "витрата" },
];

interface Props {
  table: StatementTable;
  /** Рядок «Рахунок». */
  account: ReactNode;
  onSubmit: (mapping: StatementMapping) => void;
}

export function ColumnsForm({ table, account, onSubmit }: Props) {
  const { header, rows, words, signed } = table;
  const [columns, setColumns] = useState(table.columns);
  const [types, setTypes] = useState(table.types ?? {});
  const [positive, setPositive] = useState(table.positive ?? "");
  const [split, setSplit] = useState(table.columns.amount === undefined && (table.columns.debit !== undefined || table.columns.credit !== undefined));

  // header −1: у файлі самі операції, без рядка назв.
  const titles = rows[header] ?? (rows[0] ?? []).map(() => "");
  const has = (key: string) => columns[key] !== undefined;
  const put = (key: string, value: string) => {
    const next = { ...columns };
    if (value === "-1") delete next[key];
    else next[key] = Number(value);
    setColumns(next);
    if (key === "amount") setPositive(signed.includes(Number(value)) ? "income" : "");
  };
  const options = [{ value: "-1", label: "немає" }, ...titles.map((title, i) => ({ value: String(i), label: title || `Колонка ${i + 1}` }))];
  const pick = ({ key, label }: { key: string; label: string }) => (
    <PickRow key={key} title={label} value={String(columns[key] ?? -1)} options={options} onChange={(value) => put(key, value)} />
  );

  const directions = !split && has("type") ? (words[String(columns.type)] ?? []) : [];
  const problem = !has("date")
    ? "Вкажіть колонку з датою"
    : !(split ? has("debit") || has("credit") : has("amount"))
      ? "Вкажіть колонку із сумою"
      : !has("description") && !has("name")
        ? "Вкажіть колонку з описом або отримувачем"
        : !split && has("type") && directions.length === 0
          ? "У колонці напрямку забагато різних слів. Виберіть іншу або «немає»"
          : directions.some((word) => !types[word])
            ? "Вкажіть, які слова означають витрату, а які надходження"
            : !split && !has("type") && !positive
              ? "Вкажіть, що означає сума без мінуса"
              : "";

  const submit = () => {
    const chosen = Object.fromEntries(Object.entries(columns).filter(([key]) => (split ? key !== "amount" && key !== "type" : key !== "debit" && key !== "credit")));
    onSubmit({ header, columns: chosen, types: Object.fromEntries(directions.map((word) => [word, types[word]])), positive: split || has("type") ? "" : positive });
  };

  return (
    <>
      <Footnote style={{ margin: 0 }}>Цього банку ми ще не знаємо. Перевірте, що в яких колонках: запамʼятаємо, і наступний файл прочитаємо самі.</Footnote>
      <FilePreview rows={rows} header={header} from={header} />
      <Group>
        {account}
        <PickRow
          title="Назви колонок"
          value={String(header)}
          options={[...(header < 0 ? [{ value: "-1", label: "немає у файлі" }] : []), ...rows.map((row, i) => ({ value: String(i), label: `Рядок ${i + 1}: ${row.filter(Boolean).slice(0, 3).join(", ")}` }))]}
          onChange={(value) => onSubmit({ header: Number(value) })}
        />
      </Group>
      <Section title="Колонки">
        <Group>{MAIN.map(pick)}</Group>
      </Section>
      <Section title="Сума">
        <Group>
          <PickRow
            title="Витрати й надходження"
            value={split ? "split" : "one"}
            options={[
              { value: "one", label: "в одній колонці" },
              { value: "split", label: "у різних колонках" },
            ]}
            onChange={(value) => setSplit(value === "split")}
          />
          {split ? (
            [pick({ key: "debit", label: "Витрати" }), pick({ key: "credit", label: "Надходження" })]
          ) : (
            <>
              {pick({ key: "amount", label: "Сума" })}
              {pick({ key: "type", label: "Витрата чи надходження" })}
              {!has("type") && <PickRow title="Сума без мінуса" value={positive} options={[...(positive ? [] : [{ value: "", label: "оберіть" }]), ...WAYS]} onChange={setPositive} />}
              {directions.map((word) => (
                <PickRow
                  key={word}
                  title={`«${word}»`}
                  value={types[word] ?? ""}
                  options={[...(types[word] ? [] : [{ value: "", label: "оберіть" }]), ...WAYS, { value: "skip", label: "не брати" }]}
                  onChange={(value) => setTypes({ ...types, [word]: value })}
                />
              ))}
            </>
          )}
        </Group>
      </Section>
      <Section title="Якщо є у файлі">
        <Group>{EXTRA.map(pick)}</Group>
      </Section>
      {problem && (
        <Footnote role="status" style={{ margin: 0, color: "var(--m-warn)" }}>
          {problem}
        </Footnote>
      )}
      <PrimaryButton type="button" disabled={!!problem} onClick={submit}>
        Прочитати файл
      </PrimaryButton>
    </>
  );
}
