import { endOfMonth, format, getDate, isSameDay, parse, subMonths } from "date-fns";
import { uk } from "date-fns/locale";

import { inMonthName } from "../../../mobile/months";

// Коли Гасик приносить підсумки місяця й року і як звати їхні періоди.

const MONTH_UNTIL = 5;
const YEAR_UNTIL = 14;

/** Місяць, підсумок якого час показати на Огляді: в останній день і перші дні нового. */
export function dueMonth(today: Date) {
  if (isSameDay(today, endOfMonth(today))) return format(today, "yyyy-MM");
  return getDate(today) <= MONTH_UNTIL ? format(subMonths(today, 1), "yyyy-MM") : "";
}

/** Те саме для року: 31 грудня й перші два тижні січня. */
export function dueYear(today: Date) {
  const day = format(today, "MM-dd");
  if (day === "12-31") return format(today, "yyyy");
  return day <= `01-${YEAR_UNTIL}` ? String(today.getFullYear() - 1) : "";
}

const dateOf = (month: string) => parse(`${month.slice(0, 7)}-01`, "yyyy-MM-dd", new Date());

/** «грудень» */
export const monthName = (month: string) => format(dateOf(month), "LLLL", { locale: uk });
/** «грудень 2026» */
export const monthYear = (month: string) => format(dateOf(month), "LLLL yyyy", { locale: uk });
/** «у грудні»; прийменник не лишається сам у кінці рядка. */
export const inMonth = (month: string) => inMonthName(dateOf(month).getMonth()).replace(" ", "\u00a0");
/** «Г» під стовпчиком */
export const monthLetter = (month: string) => format(dateOf(month), "LLLLL", { locale: uk }).toUpperCase();

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Період у посиланні на «Статистику». */
export const spanQuery = (from: string, to: string) => `period=custom&from=${from}&to=${to}`;
