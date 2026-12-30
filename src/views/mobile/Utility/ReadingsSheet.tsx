import { useState } from "react";
import { format, isSameMonth } from "date-fns";
import toast from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";

import type { UtilityMeter } from "../../../types";
import { useSettings } from "../../../context/SettingsContext";
import { refreshUtility } from "../../../hooks/Utility/useUtility";
import { createReading } from "../../../services/apiUtility";
import { formatMoney } from "../../../utils/helpers";
import { parseDecimal } from "../../../mobile/decimal";
import { numberField } from "../../../mobile/numberField";
import { plural } from "../../../mobile/plural";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { errorText } from "../Settings/family";
import { dateLabel, fmtNumber, groupMeters, isFlatFee, unitLabel } from "./utility";

// Показники всіх лічильників разом: одна дата, порожні поля пропускаємо.
// Тариф береться нинішній; новий вводять в окремому лічильнику.

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meters: UtilityMeter[];
}

export function ReadingsSheet({ open, onOpenChange, meters }: Props) {
  const { language } = useSettings();
  const client = useQueryClient();
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [values, setValues] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const at = date ? new Date(`${date}T12:00:00`).getTime() : 0;

  const read = (meter: UtilityMeter) => {
    const text = (values[meter.id] ?? "").trim();
    const last = meter.last_reading_date ? (meter.last_reading_value ?? 0) : null;
    if (!text) return { filled: false, value: 0, cost: 0, used: 0, first: last === null };
    const value = parseDecimal(text);
    let problem: string | undefined;
    if (!Number.isFinite(value)) problem = "Введіть число";
    // Показник заднім числом змінив би й наступне нарахування: його вносять окремо.
    else if (last !== null && dateKey(at) < dateKey(meter.last_reading_date!)) problem = `Уже є показник за ${dateLabel(meter.last_reading_date)}`;
    else if (last !== null && value < last) problem = `Не менше за ${fmtNumber(last)}`;
    const first = last === null;
    const used = problem ? 0 : first && !isFlatFee(meter.type) ? 0 : value - (last ?? 0);
    return { filled: true, value, used, cost: Math.trunc(used * meter.tariff * 100), problem, first };
  };

  const filled = meters.map((meter) => ({ meter, ...read(meter) })).filter((r) => r.filled);
  const totals = new Map<string, number>();
  for (const r of filled) totals.set(r.meter.currency, (totals.get(r.meter.currency) ?? 0) + r.cost);
  const valid = !!at && filled.length > 0 && filled.every((r) => !r.problem);

  const change = (id: string, value: string) => {
    setValues((old) => ({ ...old, [id]: value }));
    setFailed((old) => ({ ...old, [id]: "" }));
  };

  const save = async () => {
    if (!valid || saving) return;
    setSaving(true);
    const errors: Record<string, string> = {};
    const saved: string[] = [];
    // По черзі: записане зникає з форми, тож повтор надішле лише те, що не вдалося.
    for (const { meter, value } of filled) {
      try {
        await createReading({ meter_id: meter.id, date: at, value, tariff_at_date: meter.tariff });
        saved.push(meter.id);
      } catch (error) {
        errors[meter.id] = errorText(error, "Не збережено");
      }
    }
    await refreshUtility(client);
    setSaving(false);
    if (saved.length) toast.success(`Внесено ${saved.length} ${plural(saved.length, "показник", "показники", "показників")}`);
    if (!Object.keys(errors).length) return onOpenChange(false);
    setValues((old) => Object.fromEntries(Object.entries(old).filter(([id]) => !saved.includes(id))));
    setFailed(errors);
    toast.error("Не все збереглося. Спробуйте ще раз");
  };

  const groups = groupMeters(meters, "asset");

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Усі показники"
      footer={
        <PrimaryButton type="button" disabled={!valid || saving} onClick={save}>
          {saving ? "Збереження…" : "Зберегти"}
        </PrimaryButton>
      }
    >
      <Group>
        <Row title="Дата" trailing={<RowInput type="date" aria-label="Дата зняття" value={date} onChange={(e) => setDate(e.target.value)} />} />
      </Group>

      {groups.map((group) => (
        <Section key={group.name} caption={groups.length > 1 ? group.name : undefined}>
          <Group>
            {group.meters.map((meter) => {
              const { filled: has, used, cost, problem, first } = read(meter);
              const unit = unitLabel(meter.unit);
              const flat = isFlatFee(meter.type);
              const price = formatMoney(flat ? meter.tariff * 100 : cost, meter.currency, language);
              const already = !!meter.last_reading_date && isSameMonth(meter.last_reading_date, at || Date.now());
              const error = failed[meter.id] || problem;
              const subtitle = error ? (
                <span role="alert" style={{ color: "var(--m-danger)" }}>{error}</span>
              ) : flat ? (
                `${price} за місяць${already ? ` · внесено ${dateLabel(meter.last_reading_date)}` : ""}`
              ) : has ? (
                first ? "Точка відліку, без нарахування" : `${fmtNumber(used, 3)} ${unit} · ${price}`
              ) : first ? (
                "Перший показник"
              ) : (
                `Було ${fmtNumber(meter.last_reading_value)}${already ? ` · ${dateLabel(meter.last_reading_date)}` : ""}`
              );
              return (
                <Row
                  key={meter.id}
                  title={flat ? meter.name : `${meter.name}, ${unit}`}
                  subtitle={subtitle}
                  wrapSubtitle
                  trailing={
                    flat ? (
                      <Switch
                        label={`${meter.name}: нарахувати місяць`}
                        checked={has}
                        onChange={() => change(meter.id, has ? "" : String((meter.last_reading_date ? (meter.last_reading_value ?? 0) : 0) + 1))}
                      />
                    ) : (
                      <RowInput
                        type="text"
                        inputMode="decimal"
                        aria-label={`${meter.name}, показник`}
                        aria-invalid={!!error}
                        placeholder="0"
                        {...numberField(values[meter.id] ?? "", (value) => change(meter.id, value))}
                      />
                    )
                  }
                />
              );
            })}
          </Group>
        </Section>
      ))}

      {valid && (
        <Group>
          <Row title="До сплати орієнтовно" trailing={<strong>{[...totals].map(([currency, sum]) => formatMoney(sum, currency, language)).join(" + ")}</strong>} />
        </Group>
      )}
      <Footnote>Порожні поля пропустимо. Змінився тариф — внесіть показник на сторінці самого лічильника.</Footnote>
    </Sheet>
  );
}

const dateKey = (ms: number) => (ms ? format(ms, "yyyy-MM-dd") : "");
