import { useState } from "react";
import { format, isSameMonth } from "date-fns";
import toast from "react-hot-toast";
import styled from "styled-components";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { UtilityMeter } from "../../../types";
import { useSettings } from "../../../context/SettingsContext";
import { refreshUtility } from "../../../hooks/Utility/useUtility";
import { createReading, getReadings } from "../../../services/apiUtility";
import { formatMoney } from "../../../utils/helpers";
import { parseDecimal } from "../../../mobile/decimal";
import { numberField } from "../../../mobile/numberField";
import { plural } from "../../../mobile/plural";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { errorText } from "../Settings/family";
import { chargeOf, lastOf, unusualUse, valueText } from "./usage";
import { dateLabel, fmtNumber, groupMeters, isFlatFee, unitLabel } from "./utility";

// Показники всіх лічильників разом: одна дата, порожні поля пропускаємо.
// Тариф береться нинішній; новий вводять в окремому лічильнику.

const Fields = styled.span`
  display: flex;
  flex-direction: column;

  label {
    display: flex;
    align-items: baseline;
    justify-content: flex-end;
    gap: 8px;
    font-size: 13px;
    color: var(--m-label-2);
  }
`;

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
  const [nights, setNights] = useState<Record<string, string>>({});
  const { data: readings = [] } = useQuery({ queryKey: ["utilityReadings", "all"], queryFn: () => getReadings() });
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const at = date ? new Date(`${date}T12:00:00`).getTime() : 0;

  const read = (meter: UtilityMeter) => {
    const text = (values[meter.id] ?? "").trim();
    const nightText = meter.two_zone ? (nights[meter.id] ?? "").trim() : "";
    const last = lastOf(meter);
    const first = !last || (last.night != null) !== !!meter.two_zone;
    if (!text && !nightText) return { filled: false, value: 0, night: null, cost: 0, used: 0, first, odd: null };
    const value = parseDecimal(text);
    const night = meter.two_zone ? parseDecimal(nightText) : null;
    let problem: string | undefined;
    if (meter.two_zone && (!text || !nightText)) problem = "Потрібні обидва показники: день і ніч";
    else if (!Number.isFinite(value) || (night !== null && !Number.isFinite(night))) problem = "Введіть число";
    // Показник заднім числом змінив би й наступне нарахування: його вносять окремо.
    else if (last && dateKey(at) < dateKey(last.date)) problem = `Уже є показник за ${dateLabel(last.date)}`;
    else if (!first && (value < last.value || (night ?? 0) < (last.night ?? 0))) problem = `Не менше за ${valueText(last.value, last.night)}`;
    const charge = problem ? null : chargeOf(meter, last, { date: at, value, night, tariff: meter.tariff, tariffNight: meter.tariff_night ?? 0 });
    const odd = charge && last && !charge.baseline ? unusualUse(meter, readings.filter((r) => r.meter_id === meter.id), last.date, at, charge.used) : null;
    return { filled: true, value, night, used: charge?.used ?? 0, cost: charge?.cost ?? 0, problem, first, odd };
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
    for (const { meter, value, night } of filled) {
      try {
        await createReading({ meter_id: meter.id, date: at, value, tariff_at_date: meter.tariff, ...(night !== null && { value_night: night, tariff_night: meter.tariff_night }) });
        saved.push(meter.id);
      } catch (error) {
        errors[meter.id] = errorText(error, "Не збережено");
      }
    }
    await refreshUtility(client);
    setSaving(false);
    if (saved.length) toast.success(`Внесено ${saved.length} ${plural(saved.length, "показник", "показники", "показників")}`);
    if (!Object.keys(errors).length) return onOpenChange(false);
    const rest = (old: Record<string, string>) => Object.fromEntries(Object.entries(old).filter(([id]) => !saved.includes(id)));
    setValues(rest);
    setNights(rest);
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
              const { filled: has, used, cost, problem, first, odd } = read(meter);
              const unit = unitLabel(meter.unit);
              const flat = isFlatFee(meter.type);
              const price = formatMoney(flat ? Math.max(0, meter.tariff * 100 - (meter.subsidy ?? 0)) : cost, meter.currency, language);
              const already = !!meter.last_reading_date && isSameMonth(meter.last_reading_date, at || Date.now());
              const error = failed[meter.id] || problem;
              const subtitle = error ? (
                <span role="alert" style={{ color: "var(--m-danger)" }}>{error}</span>
              ) : flat ? (
                `${price} за місяць${already ? ` · внесено ${dateLabel(meter.last_reading_date)}` : ""}`
              ) : has ? (
                first ? "Точка відліку, без нарахування" : (
                  <>
                    {`${fmtNumber(used, 3)} ${unit} · ${price}`}
                    {odd && <span style={{ display: "block", color: "var(--m-warn)" }}>{odd.more ? "Більше, ніж звично" : "Менше, ніж звично"}: {odd.text}</span>}
                  </>
                )
              ) : first ? (
                "Перший показник"
              ) : (
                `Було ${valueText(meter.last_reading_value, meter.last_reading_night)}${already ? ` · ${dateLabel(meter.last_reading_date)}` : ""}`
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
                      <Fields>
                        <label>
                          {meter.two_zone && "день"}
                          <RowInput
                            type="text"
                            inputMode="decimal"
                            aria-label={`${meter.name}, показник${meter.two_zone ? " вдень" : ""}`}
                            aria-invalid={!!error}
                            placeholder="0"
                            {...numberField(values[meter.id] ?? "", (value) => change(meter.id, value))}
                          />
                        </label>
                        {meter.two_zone && (
                          <label>
                            ніч
                            <RowInput
                              type="text"
                              inputMode="decimal"
                              aria-label={`${meter.name}, показник уночі`}
                              aria-invalid={!!error}
                              placeholder="0"
                              {...numberField(nights[meter.id] ?? "", (value) => {
                                setNights((old) => ({ ...old, [meter.id]: value }));
                                setFailed((old) => ({ ...old, [meter.id]: "" }));
                              })}
                            />
                          </label>
                        )}
                      </Fields>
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
