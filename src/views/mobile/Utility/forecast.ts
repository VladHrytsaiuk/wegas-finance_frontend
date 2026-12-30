import { addMonths, differenceInCalendarDays, getDaysInMonth, startOfMonth, subYears } from "date-fns";

import type { UtilityMeter, UtilityReading } from "../../../types";
import { isFlatFee } from "./utility";

// Прогноз комуналки: скільки спожито за день між показниками, помножене на нинішній
// тариф. Місяць рахуємо за тим самим місяцем торік (опалення й газ сезонні), а коли
// торішніх показників немає — за середнім останнього року.

/** Довше без показників: лічильник, мабуть, уже не ведуть. */
const STALE_DAYS = 180;
/** Стільки місяця мають покривати торішні показники, щоб йому вірити. */
const ENOUGH = 0.8;

interface Span {
  from: number;
  to: number;
  perDay: number;
}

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

/** Дні без годин: перехід на літній час не зсуває межі. */
const dayOf = (date: Date | number) => differenceInCalendarDays(date, new Date(2000, 0, 1));

function spansOf(readings: UtilityReading[]): Span[] {
  const sorted = [...readings].sort((a, b) => a.date - b.date || a.value - b.value);
  const spans: Span[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const from = dayOf(sorted[i - 1].date);
    const to = dayOf(sorted[i].date);
    const used = sorted[i].value - sorted[i - 1].value;
    if (to > from && used >= 0) spans.push({ from, to, perDay: used / (to - from) });
  }
  return spans;
}

function usedBetween(spans: Span[], from: number, to: number) {
  let used = 0;
  let days = 0;
  for (const span of spans) {
    const overlap = Math.min(span.to, to) - Math.max(span.from, from);
    if (overlap <= 0) continue;
    days += overlap;
    used += overlap * span.perDay;
  }
  return { used, days };
}

export function forecastUtility(meters: UtilityMeter[], readings: UtilityReading[], now = new Date()): UtilityForecast {
  const next = addMonths(startOfMonth(now), 1);
  const today = dayOf(now);
  const result: UtilityForecast = { month: next, items: [], skipped: [], averaged: false };

  for (const meter of meters) {
    const price = meter.tariff * 100;
    if (isFlatFee(meter.type)) {
      result.items.push({ meter, month: Math.round(price), year: Math.round(price * 12), basis: "flat" });
      continue;
    }
    const spans = spansOf(readings.filter((r) => r.meter_id === meter.id));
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
      return { known, cost: (known ? past.used / past.days : recent.used / recent.days) * days * price };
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
