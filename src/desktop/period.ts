import {
  addDays,
  addMonths,
  addYears,
  endOfMonth,
  endOfYear,
  format,
  isSameDay,
  startOfDay,
  startOfMonth,
  startOfYear,
} from "date-fns";
import { uk } from "date-fns/locale";

import { PERIODS, type CustomRange, type PeriodKey, type Range } from "../views/mobile/Statistics/statistics";

// Період одним рядком: «Грудень 2026». Стрілки є в дня, місяця й року: там
// зрозуміло, що буде далі. «Останні 30 днів» зсувати нікуди, тож і стрілок немає.

const DAY = "yyyy-MM-dd";
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Shape = "day" | "month" | "year" | "days";

function shapeOf(key: PeriodKey, range: Range): Shape {
  if (key === "month" || key === "last_month") return "month";
  if (key === "year") return "year";
  const from = new Date(range.from);
  const to = new Date(range.to);
  if (isSameDay(from, to)) return "day";
  if (isSameDay(from, startOfMonth(from)) && isSameDay(to, endOfMonth(from))) return "month";
  if (isSameDay(from, startOfYear(from)) && isSameDay(to, endOfYear(from))) return "year";
  return "days";
}

export function periodTitle(key: PeriodKey, range: Range): string {
  if (key === "all") return "Весь час";
  const from = new Date(range.from);
  const to = new Date(range.to);
  const shape = shapeOf(key, range);
  if (shape === "month") return capital(format(from, "LLLL yyyy", { locale: uk }));
  if (shape === "year") return `${format(from, "yyyy")} рік`;
  if (key !== "custom") return PERIODS.find((p) => p.key === key)?.label ?? "";
  const sameYear = from.getFullYear() === new Date().getFullYear() && to.getFullYear() === from.getFullYear();
  const day = (d: Date) => format(d, sameYear ? "d MMM" : "d MMM yyyy", { locale: uk });
  return isSameDay(from, to) ? day(from) : `${day(from)} – ${day(to)}`;
}

export interface Neighbour {
  range: CustomRange;
  /** «Листопад 2026» або «2025 рік»: підказка каже, куди веде стрілка. */
  title: string;
}

/** Сусідній день, місяць чи рік; undefined — період не календарний або далі майбутнє. */
export function neighbourPeriod(key: PeriodKey, range: Range, step: 1 | -1): Neighbour | undefined {
  if (key === "all") return undefined;
  const shape = shapeOf(key, range);
  if (shape === "days") return undefined;
  const from = new Date(range.from);
  const start = shape === "day" ? addDays(startOfDay(from), step) : shape === "month" ? addMonths(startOfMonth(from), step) : addYears(startOfYear(from), step);
  if (start.getTime() > Date.now()) return undefined;
  const end = shape === "day" ? start : shape === "month" ? endOfMonth(start) : endOfYear(start);
  return {
    range: { from: format(start, DAY), to: format(end, DAY) },
    title: periodTitle("custom", { from: start.getTime(), to: end.getTime() }),
  };
}

/** Межі поточного місяця — початок для «свого періоду», коли дат ще немає. */
export const rangeToCustom = (range: Range): CustomRange => ({
  from: format(new Date(range.from || Date.now()), DAY),
  to: format(new Date(range.to), DAY),
});
