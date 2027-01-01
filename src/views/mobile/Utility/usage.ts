import { differenceInCalendarDays, differenceInCalendarMonths } from "date-fns";

import type { UtilityMeter, UtilityReading } from "../../../types";
import { fmtNumber, isFlatFee, unitLabel } from "./utility";

// Скільки спожито за день, скільки це коштує (так само рахує сервер) і чи звичне воно.

export interface Span {
  from: number;
  to: number;
  perDay: number;
}

/** Дні без годин: перехід на літній час не зсуває межі. */
export const dayOf = (date: Date | number) => differenceInCalendarDays(date, new Date(2000, 0, 1));

const totalOf = (r: Pick<UtilityReading, "value" | "value_night">) => r.value + (r.value_night ?? 0);
const zoned = (r: Pick<UtilityReading, "value_night">) => r.value_night != null;

export function spansOf(readings: UtilityReading[]): Span[] {
  const sorted = [...readings].sort((a, b) => a.date - b.date || a.value - b.value);
  const spans: Span[] = [];
  for (let i = 1; i < sorted.length; i++) {
    // Перейшли на дві зони чи назад: цифри до й після не порівняти.
    if (zoned(sorted[i]) !== zoned(sorted[i - 1])) continue;
    const from = dayOf(sorted[i - 1].date);
    const to = dayOf(sorted[i].date);
    const used = totalOf(sorted[i]) - totalOf(sorted[i - 1]);
    if (to > from && used >= 0) spans.push({ from, to, perDay: used / (to - from) });
  }
  return spans;
}

export function usedBetween(spans: Span[], from: number, to: number) {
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

export interface Previous {
  date: number;
  value: number;
  night: number | null;
}

/** Останній показник, записаний у самому лічильнику. */
export const lastOf = (meter: UtilityMeter): Previous | undefined =>
  meter.last_reading_date ? { date: meter.last_reading_date, value: meter.last_reading_value ?? 0, night: meter.last_reading_night ?? null } : undefined;

export interface Draft {
  date: number;
  value: number;
  night: number | null;
  tariff: number;
  tariffNight: number;
  /** Після цієї дати вже є показник: доставку й субсидію той і врахував. */
  backdated?: boolean;
  fee?: number;
  subsidy?: number;
}

/** Нарахування в копійках. baseline — точка відліку, платити нема за що. */
export function chargeOf(meter: UtilityMeter, previous: Previous | undefined, draft: Draft) {
  const flat = isFlatFee(meter.type);
  const comparable = !!previous && (previous.night != null) === (draft.night != null);
  const baseline = !comparable && !(flat && !previous);
  const day = baseline ? 0 : draft.value - (previous?.value ?? 0);
  const night = baseline ? 0 : (draft.night ?? 0) - (previous?.night ?? 0);
  const use = Math.round((day * draft.tariff + night * draft.tariffNight) * 100);
  const months = baseline || (draft.backdated && !flat) ? 0 : flat ? Math.round(day) : Math.max(0, differenceInCalendarMonths(draft.date, previous!.date));
  const usualFee = flat ? 0 : (meter.fixed_fee ?? 0) * months;
  const usualSubsidy = (meter.subsidy ?? 0) * months;
  const fee = draft.fee ?? usualFee;
  const subsidy = Math.min(draft.subsidy ?? usualSubsidy, Math.max(0, use + fee));
  return { baseline, day, night, used: day + night, use, months, usualFee, usualSubsidy, fee, subsidy, cost: use + fee - subsidy };
}

/** Взимку гріємось, влітку ні: порівнювати можна лише з тим самим часом торік. */
const SEASONAL = ["gas", "heating"];
const MORE = 1.6;
const LESS = 0.4;

/** Споживання помітно інше, ніж торік у цей час, а без торішніх показників — ніж у середньому. */
export function unusualUse(meter: UtilityMeter, before: UtilityReading[], from: number, to: number, used: number): { more: boolean; text: string } | null {
  const start = dayOf(from);
  const end = dayOf(to);
  const days = end - start;
  if (isFlatFee(meter.type) || days < 5) return null;
  const spans = spansOf(before.filter((r) => r.date <= from));
  const past = usedBetween(spans, start - 365, end - 365);
  const lastYear = past.days >= days * 0.8;
  if (!lastYear && SEASONAL.includes(meter.type)) return null;
  const base = lastYear ? past : usedBetween(spans, start - 365, start);
  if (base.used <= 0 || base.days < (lastYear ? 1 : 20)) return null;
  const usual = base.used / base.days;
  const now = used / days;
  if (now < usual * MORE && now > usual * LESS) return null;
  const unit = unitLabel(meter.unit);
  const more = now > usual;
  return {
    more,
    text: `${fmtNumber(now)} ${unit} за день, а ${lastYear ? "торік у цей час" : "зазвичай"} ${fmtNumber(usual)}`,
  };
}

/** «1 100 / 450» у двозонного: день і ніч. */
export const valueText = (value?: number | null, night?: number | null) => (night == null ? fmtNumber(value) : `${fmtNumber(value)} / ${fmtNumber(night)}`);
