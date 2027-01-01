import { useState } from "react";
import { format } from "date-fns";
import styled from "styled-components";

import type { UtilityMeter } from "../../../types";
import { useUtilityReadings } from "../../../hooks/Utility/useUtility";
import { useSettings } from "../../../context/SettingsContext";
import { formatMoney } from "../../../utils/helpers";
import { decimalInput, parseDecimal } from "../../../mobile/decimal";
import { RowInput } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { chargeOf, unusualUse, valueText, type Previous } from "./usage";
import { dateLabel, fmtNumber, isFlatFee, unitLabel } from "./utility";
import { numberField } from "../../../mobile/numberField";
import { plural } from "../../../mobile/plural";

// Внесення показника: дата, цифри (не менші за попередні) і тариф на цей
// момент — новий тариф запам'ятовується в лічильнику.

const ErrorText = styled.p`
  margin: 0;
  font-size: 15px;
  color: var(--m-danger);
`;

const Notice = styled.p`
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  font-size: 15px;
  line-height: 1.35;
  color: var(--m-warn);
`;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meter: UtilityMeter;
}

export function ReadingSheet({ open, onOpenChange, meter }: Props) {
  const { language } = useSettings();
  const { readings, addReading } = useUtilityReadings(meter.id);
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [value, setValue] = useState("");
  const [tariff, setTariff] = useState(decimalInput(meter.tariff));
  const [night, setNight] = useState("");
  const [tariffNight, setTariffNight] = useState(decimalInput(meter.tariff_night ?? 0));
  const [fee, setFee] = useState<string | null>(null);
  const [subsidy, setSubsidy] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const zones = !!meter.two_zone;
  const flat = isFlatFee(meter.type);
  const unit = unitLabel(meter.unit);
  const at = date ? new Date(`${date}T12:00:00`).getTime() : 0;

  // Дату можна вказати й заднім числом: рівняємось на показник перед нею.
  const earlier = readings.filter((r) => r.date <= at).sort((a, b) => b.date - a.date)[0];
  const previous: Previous | undefined = earlier && { date: earlier.date, value: earlier.value, night: earlier.value_night ?? null };
  const backdated = readings.some((r) => r.date > at);
  const valueNumber = parseDecimal(value);
  const nightNumber = zones ? parseDecimal(night) : 0;
  const tariffNumber = parseDecimal(tariff);
  const tariffNightNumber = zones ? parseDecimal(tariffNight) : 0;
  const minor = (text: string | null) => (text === null ? undefined : text.trim() === "" ? 0 : Math.round(parseDecimal(text) * 100));

  const comparable = !!previous && (previous.night != null) === zones;
  const lowerDay = value.trim() !== "" && comparable && valueNumber < previous.value;
  const lowerNight = zones && night.trim() !== "" && comparable && nightNumber < (previous.night ?? 0);
  const positive = (n: number) => Number.isFinite(n) && n >= 0;
  const valid =
    value.trim() !== "" &&
    positive(valueNumber) &&
    (!zones || (night.trim() !== "" && positive(nightNumber) && tariffNightNumber > 0)) &&
    Number.isFinite(tariffNumber) &&
    tariffNumber > 0 &&
    positive(minor(fee) ?? 0) &&
    positive(minor(subsidy) ?? 0) &&
    !!at &&
    !lowerDay &&
    !lowerNight;

  const charge = valid
    ? chargeOf(meter, previous, { date: at, value: valueNumber, night: zones ? nightNumber : null, tariff: tariffNumber, tariffNight: tariffNightNumber, backdated, fee: minor(fee), subsidy: minor(subsidy) })
    : null;
  const odd = charge && !charge.baseline && previous ? unusualUse(meter, readings, previous.date, at, charge.used) : null;
  const money = (sum: number) => formatMoney(sum, meter.currency, language);
  const sumOf = (text: string | null, usual: number) => text ?? (usual ? decimalInput(usual / 100) : "");

  const save = () => {
    if (!valid || saving) return;
    setSaving(true);
    addReading(
      {
        meter_id: meter.id,
        date: at,
        value: valueNumber,
        tariff_at_date: tariffNumber,
        ...(zones && { value_night: nightNumber, tariff_night: tariffNightNumber }),
        ...(charge && !charge.baseline && fee !== null && { fixed_fee_now: minor(fee) }),
        ...(charge && !charge.baseline && subsidy !== null && { subsidy_now: minor(subsidy) }),
      },
      {
        onSuccess: () => {
          setSaving(false);
          onOpenChange(false);
        },
        onError: () => setSaving(false),
      },
    );
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Внести показник"
      footer={
        <PrimaryButton type="button" disabled={!valid || saving} onClick={save}>
          {saving ? "Збереження…" : "Зберегти"}
        </PrimaryButton>
      }
    >
      <Group>
        <Row
          title="Попередній показник"
          subtitle={previous ? dateLabel(previous.date) : undefined}
          trailing={
            <Meta>
              {previous ? `${valueText(previous.value, previous.night)} ${unit}` : "немає"}
            </Meta>
          }
        />
        <Row
          title="Дата"
          trailing={
            <RowInput
              type="date"
              aria-label="Дата зняття"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          }
        />
        <Row
          title={zones ? "Показник вдень" : `Показник, ${unit}`}
          trailing={
            <RowInput
              type="text"
              inputMode="decimal"
              aria-label="Поточний показник"
              placeholder="0"
              {...numberField(value, setValue)}
              autoFocus
            />
          }
        />
        {zones && (
          <Row
            title="Показник уночі"
            trailing={<RowInput type="text" inputMode="decimal" aria-label="Показник уночі" placeholder="0" {...numberField(night, setNight)} />}
          />
        )}
      </Group>
      {(lowerDay || lowerNight) && previous && (
        <ErrorText role="alert">Показник не може бути меншим за попередній ({fmtNumber(lowerDay ? previous.value : previous.night)}).</ErrorText>
      )}
      {odd && (
        <Notice role="status">
          <strong>{odd.more ? "Більше, ніж звично" : "Менше, ніж звично"}</strong>
          {odd.text}. Перевірте цифри.
        </Notice>
      )}

      <Section caption="Тариф">
        <Group>
          <Row
            title={zones ? `Вдень за 1 ${unit}` : `Ціна за 1 ${unit}`}
            trailing={
              <RowInput
                type="text"
                inputMode="decimal"
                aria-label="Тариф на цей момент"
                {...numberField(tariff, setTariff)}
              />
            }
          />
          {zones && (
            <Row
              title={`Уночі за 1 ${unit}`}
              trailing={<RowInput type="text" inputMode="decimal" aria-label="Тариф уночі" {...numberField(tariffNight, setTariffNight)} />}
            />
          )}
        </Group>
        <Meta as="p" style={{ margin: "4px 0 0" }}>
          Якщо тариф змінився, введіть нову ціну: вона збережеться для цього
          показника й стане поточною для лічильника.
        </Meta>
      </Section>

      {charge && !charge.baseline && (!!meter.fixed_fee || !!meter.subsidy) && (
        <Section caption={charge.months > 1 ? `За ${charge.months} ${plural(charge.months, "місяць", "місяці", "місяців")}` : "За місяць"}>
          <Group>
            {!!meter.fixed_fee && !flat && (
              <Row title="Доставка, ₴" trailing={<RowInput type="text" inputMode="decimal" aria-label="Доставка" placeholder="0" {...numberField(sumOf(fee, charge.usualFee), setFee)} />} />
            )}
            {!!meter.subsidy && (
              <Row title="Субсидія, ₴" trailing={<RowInput type="text" inputMode="decimal" aria-label="Субсидія" placeholder="0" {...numberField(sumOf(subsidy, charge.usualSubsidy), setSubsidy)} />} />
            )}
          </Group>
        </Section>
      )}

      {charge?.baseline && (
        <Meta as="p" style={{ margin: "4px 0 0" }}>
          {previous ? "Лічильник рахує зони по-новому: цей показник стане новою точкою відліку, нарахування не буде." : "Це перший показник: він стане точкою відліку, нарахування не буде."}
        </Meta>
      )}
      {charge && !charge.baseline && (
        <Group>
          <Row
            title="До сплати орієнтовно"
            wrapSubtitle
            subtitle={[
              zones
                ? `день ${fmtNumber(charge.day, 3)} × ${fmtNumber(tariffNumber, 4)}, ніч ${fmtNumber(charge.night, 3)} × ${fmtNumber(tariffNightNumber, 4)}`
                : `${fmtNumber(charge.used, 3)} ${unit} × ${fmtNumber(tariffNumber, 4)}`,
              charge.fee > 0 && `доставка ${money(charge.fee)}`,
              charge.subsidy > 0 && `субсидія −${money(charge.subsidy)}`,
            ]
              .filter(Boolean)
              .join(", ")}
            trailing={<strong>{money(charge.cost)}</strong>}
          />
        </Group>
      )}
    </Sheet>
  );
}
