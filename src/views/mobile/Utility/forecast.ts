import { addMonths, getDaysInMonth, startOfMonth, subYears } from "date-fns";

import type { UtilityMeter, UtilityReading } from "../../../types";
import { dayOf, spansOf, usedBetween } from "./usage";
import { isFlatFee } from "./utility";

// Прогноз комуналки: скільки спожито за день між показниками, помножене на нинішній
// тариф. Місяць рахуємо за тим самим місяцем торік (опалення й газ сезонні), а коли
// торішніх показників немає — за середнім останнього року.

/** Довше без показників: лічильник, мабуть, уже не ведуть. */
const STALE_DAYS = 180;
/** Стільки місяця мають покривати торішні показники, щоб йому вірити. */
const ENOUGH = 0.8;

export interface MeterForecast {
  meter: UtilityMeter;
  /** Мінорні одиниці валюти лічильника. */
  month: number;
  year: number;
  /** Наступний місяць: за торішнім, за середнім чи сталий платіж. */
  basis: "year" | "average" | "flat";
}

export interface UtilityForecast {
  /** Перше число наступного місяця. */
  month: Date;
  items: MeterForecast[];
  /** Лічильники, для яких показників замало. */
  skipped: UtilityMeter[];
  /** Хоч один місяць пораховано за середнім. */
  averaged: boolean;
}

/** Ціна одиниці в копійках; у двозонного — середня за часткою ночі в останніх показниках. */
function averagePrice(meter: UtilityMeter, readings: UtilityReading[]): number {
  if (!meter.two_zone) return meter.tariff * 100;
  const recent = readings.filter((r) => r.value_night != null).sort((a, b) => b.date - a.date).slice(0, 12);
  const used = recent.reduce((sum, r) => sum + r.diff, 0);
  const night = used > 0 ? recent.reduce((sum, r) => sum + (r.diff_night ?? 0), 0) / used : 0;
  return (meter.tariff * (1 - night) + (meter.tariff_night ?? 0) * night) * 100;
}

export function forecastUtility(meters: UtilityMeter[], readings: UtilityReading[], now = new Date()): UtilityForecast {
  const next = addMonths(startOfMonth(now), 1);
  const today = dayOf(now);
  const result: UtilityForecast = { month: next, items: [], skipped: [], averaged: false };

  for (const meter of meters) {
    const own = readings.filter((r) => r.meter_id === meter.id);
    const price = averagePrice(meter, own);
    const extra = (meter.fixed_fee ?? 0) - (meter.subsidy ?? 0);
    if (isFlatFee(meter.type)) {
      result.items.push({ meter, month: Math.max(0, Math.round(price + extra)), year: Math.max(0, Math.round((price + extra) * 12)), basis: "flat" });
      continue;
    }
    const spans = spansOf(own);
    const last = spans.at(-1);
    const recent = last && usedBetween(spans, last.to - 365, last.to);
    if (!last || !recent?.days || today - last.to > STALE_DAYS) {
      result.skipped.push(meter);
      continue;
    }

    const costs = Array.from({ length: 12 }, (_, i) => {
      const month = addMonths(next, i);
      const days = getDaysInMonth(month);
      const before = subYears(month, 1);
      const length = getDaysInMonth(before);
      const past = usedBetween(spans, dayOf(before), dayOf(before) + length);
      const known = past.days >= length * ENOUGH;
      return { known, cost: Math.max(0, (known ? past.used / past.days : recent.used / recent.days) * days * price + extra) };
    });
    if (costs.some((c) => !c.known)) result.averaged = true;
    result.items.push({
      meter,
      month: Math.round(costs[0].cost),
      year: Math.round(costs.reduce((sum, c) => sum + c.cost, 0)),
      basis: costs[0].known ? "year" : "average",
    });
  }
  return result;
}

/** Суми за валютами: різні валюти разом не складаємо. */
export function forecastTotals(items: MeterForecast[], period: "month" | "year"): [currency: string, amount: number][] {
  const totals = new Map<string, number>();
  for (const item of items) totals.set(item.meter.currency, (totals.get(item.meter.currency) ?? 0) + item[period]);
  return [...totals];
}
